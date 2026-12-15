import { useEffect, useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { ArrowRight, Eye, EyeOff, Lock, Mail, ShieldCheck } from 'lucide-react'
import { AuthShell } from '@/components/auth/AuthShell'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { FormField } from '@/components/ui/FormField'
import { Input } from '@/components/ui/Input'
import { ROUTES, SESSION_KEYS } from '@/lib/constants'
import { getErrorMessage, getFieldErrors } from '@/lib/axios'
import { useAuth } from '@/contexts/useAuth'
import {
  DEMO_ROLE_PRESETS,
  developmentAuthService,
  type DemoRoleKey,
} from '@/services/development-auth.service'

export function LoginPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const { login: authenticate } = useAuth()
  const showQuickLogin = developmentAuthService.isEnabled()

  const [login, setLogin] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [rememberMe, setRememberMe] = useState(true)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [serverError, setServerError] = useState('')
  const [sessionMessage, setSessionMessage] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [quickRoleLoading, setQuickRoleLoading] = useState<DemoRoleKey | null>(null)

  useEffect(() => {
    try {
      if (sessionStorage.getItem(SESSION_KEYS.SESSION_EXPIRED) === 'true') {
        setSessionMessage('Your session has expired. Please sign in again.')
        sessionStorage.removeItem(SESSION_KEYS.SESSION_EXPIRED)
      }
    } catch {
      // ignore storage errors
    }
  }, [])

  useEffect(() => {
    if (!showQuickLogin) return
    const params = new URLSearchParams(location.search)
    const roleParam = params.get('role') as DemoRoleKey | null
    if (!roleParam) return
    const preset = DEMO_ROLE_PRESETS.find((item) => item.key === roleParam)
    if (preset) {
      setLogin(preset.login)
      setPassword(preset.password)
    }
  }, [location.search, showQuickLogin])

  function getPostLoginDestination() {
    const params = new URLSearchParams(location.search)
    const returnTo = params.get('returnTo') ?? params.get('from')
    return returnTo?.startsWith('/') && !returnTo.startsWith('//')
      ? returnTo
      : ROUTES.DASHBOARD
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const nextErrors: Record<string, string> = {}
    if (!login.trim()) nextErrors.login = 'Enter your email or mobile number.'
    if (!password) nextErrors.password = 'Enter your password.'
    setErrors(nextErrors)
    setServerError('')
    if (Object.keys(nextErrors).length) return

    setIsSubmitting(true)
    try {
      await authenticate({ login: login.trim(), password }, rememberMe)
      navigate(getPostLoginDestination(), { replace: true })
    } catch (error) {
      setServerError(
        getErrorMessage(error, 'We could not sign you in. Check your details and try again.'),
      )
      const fieldErrors = getFieldErrors(error)
      if (fieldErrors.email && !fieldErrors.login) fieldErrors.login = fieldErrors.email
      if (fieldErrors.mobile && !fieldErrors.login) fieldErrors.login = fieldErrors.mobile
      if (fieldErrors.phone && !fieldErrors.login) fieldErrors.login = fieldErrors.phone
      setErrors(fieldErrors)
    } finally {
      setIsSubmitting(false)
    }
  }

  async function handleQuickSignIn(roleKey: DemoRoleKey) {
    if (isSubmitting || quickRoleLoading) return
    const preset = DEMO_ROLE_PRESETS.find((item) => item.key === roleKey)
    if (!preset) return

    setServerError('')
    setErrors({})
    setLogin(preset.login)
    setPassword(preset.password)
    setQuickRoleLoading(roleKey)
    try {
      await authenticate({ login: preset.login, password: preset.password }, true)
      navigate(getPostLoginDestination(), { replace: true })
    } catch (error) {
      setServerError(
        getErrorMessage(error, 'We could not sign you in with that workspace preset.'),
      )
    } finally {
      setQuickRoleLoading(null)
    }
  }

  return (
    <AuthShell
      activeTab="login"
      title="Welcome back"
      subtitle="Sign in with your organization or individual account."
    >
      <form onSubmit={handleSubmit} className="space-y-5" noValidate>
        {sessionMessage && <Alert variant="info">{sessionMessage}</Alert>}
        {serverError && <Alert variant="error">{serverError}</Alert>}

        <FormField label="Email or mobile number" htmlFor="login" error={errors.login}>
          <div className="relative">
            <Mail
              size={16}
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted"
              aria-hidden="true"
            />
            <Input
              id="login"
              type="text"
              autoComplete="username"
              required
              placeholder="you@organization.edu"
              value={login}
              onChange={(event) => {
                setLogin(event.target.value)
                setServerError('')
                setErrors((current) => ({ ...current, login: '' }))
              }}
              aria-invalid={Boolean(errors.login)}
              className="h-11 pl-10 pr-3.5"
            />
          </div>
        </FormField>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="password" className="text-xs font-medium text-foreground-strong">
              Password
            </label>
            <Link
              to={ROUTES.FORGOT_PASSWORD}
              className="text-xs font-semibold text-primary transition-colors hover:text-primary-dark"
            >
              Forgot password?
            </Link>
          </div>
          <div className="relative">
            <Lock
              size={16}
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted"
              aria-hidden="true"
            />
            <Input
              id="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              required
              placeholder="Enter your password"
              value={password}
              onChange={(event) => {
                setPassword(event.target.value)
                setServerError('')
                setErrors((current) => ({ ...current, password: '' }))
              }}
              aria-invalid={Boolean(errors.password)}
              className="h-11 pl-10 pr-10"
            />
            <button
              type="button"
              onClick={() => setShowPassword((visible) => !visible)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted transition-colors hover:text-foreground-strong"
            >
              {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
          {errors.password && (
            <p className="text-xs font-medium text-error" role="alert">
              {errors.password}
            </p>
          )}
        </div>

        <label className="flex cursor-pointer items-center gap-2.5 text-xs text-muted">
          <input
            type="checkbox"
            checked={rememberMe}
            onChange={(event) => setRememberMe(event.target.checked)}
            className="h-4 w-4 rounded accent-primary"
          />
          <span>Keep me signed in</span>
        </label>

        <div className="pt-1">
          <Button
            type="submit"
            className="h-11 w-full text-sm"
            loading={isSubmitting}
            disabled={Boolean(quickRoleLoading)}
          >
            <span>Sign in</span>
            <ArrowRight size={15} className="ml-1.5" aria-hidden="true" />
          </Button>
        </div>

        {showQuickLogin && (
          <div className="space-y-2.5 rounded-xl border border-border bg-surface p-3.5">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted">
              <ShieldCheck size={13} className="text-primary" aria-hidden="true" />
              <span>Quick workspace sign-in</span>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {DEMO_ROLE_PRESETS.map((preset) => (
                <button
                  key={preset.key}
                  type="button"
                  disabled={isSubmitting || Boolean(quickRoleLoading)}
                  onClick={() => void handleQuickSignIn(preset.key)}
                  title={`${preset.login} / ${preset.password}`}
                  className="flex flex-col items-start rounded-lg border border-border bg-card px-2.5 py-2 text-left transition-colors hover:border-primary/50 hover:bg-primary-soft/30 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <span className="text-xs font-semibold text-foreground-strong">
                    {quickRoleLoading === preset.key ? 'Signing in...' : preset.label}
                  </span>
                  <span className="w-full truncate text-[10px] text-muted">{preset.login}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        <p className="border-t border-border pt-5 text-center text-xs text-muted">
          New learner?{' '}
          <Link
            to={ROUTES.SIGNUP}
            className="font-semibold text-primary hover:text-primary-dark"
          >
            Create an individual account
          </Link>
        </p>
      </form>
    </AuthShell>
  )
}