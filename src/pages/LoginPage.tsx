import { useEffect, useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react'
import { AuthShell } from '@/components/auth/AuthShell'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { FormField } from '@/components/ui/FormField'
import { Input } from '@/components/ui/Input'
import { ROUTES, SESSION_KEYS } from '@/lib/constants'
import { getErrorMessage, getFieldErrors } from '@/lib/axios'
import { useAuth } from '@/contexts/useAuth'
import { authService } from '@/services/auth.service'
import type {
  AuthLoginPayload,
  MfaLoginChallengeData,
  MfaSetupResponse,
} from '@/types/auth'
import {
  DEMO_ROLE_PRESETS,
  developmentAuthService,
  type DemoRoleKey,
} from '@/services/development-auth.service'

type MfaStepState =
  | null
  | { kind: 'verify'; challenge: string }
  | {
      kind: 'enrol'
      enrolmentToken: string
      setup: MfaSetupResponse | null
      setupLoading: boolean
    }
  | {
      kind: 'recovery'
      recoveryCodes: string[]
      session: AuthLoginPayload
    }

export function LoginPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const { login: authenticate, verifyMfa, completeMfaSession } = useAuth()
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

  const [mfaStep, setMfaStep] = useState<MfaStepState>(null)
  const [mfaCode, setMfaCode] = useState('')
  const [mfaError, setMfaError] = useState('')
  const [mfaSubmitting, setMfaSubmitting] = useState(false)
  const [copiedTarget, setCopiedTarget] = useState<'secret' | 'recovery' | null>(null)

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

  async function loadMfaSetup(enrolmentToken: string) {
    setMfaError('')
    setMfaStep({
      kind: 'enrol',
      enrolmentToken,
      setup: null,
      setupLoading: true,
    })
    try {
      const setup = await authService.setupMfa(enrolmentToken)
      setMfaStep({
        kind: 'enrol',
        enrolmentToken,
        setup,
        setupLoading: false,
      })
    } catch (error) {
      setMfaStep({
        kind: 'enrol',
        enrolmentToken,
        setup: null,
        setupLoading: false,
      })
      setMfaError(
        getErrorMessage(error, 'Unable to initialize authenticator setup. Please try again.'),
      )
    }
  }

  async function beginMfaFlow(mfa: MfaLoginChallengeData) {
    setMfaCode('')
    setMfaError('')
    setCopiedTarget(null)
    if (mfa.mfa_enrolment_required && mfa.enrolment_token) {
      await loadMfaSetup(mfa.enrolment_token)
      return
    }
    if (mfa.mfa_challenge) {
      setMfaStep({ kind: 'verify', challenge: mfa.mfa_challenge })
      return
    }
    setServerError(
      mfa.message || 'Two-step verification is required, but no verification challenge was provided.',
    )
  }

  function resetToPasswordLogin() {
    setMfaStep(null)
    setMfaCode('')
    setMfaError('')
    setCopiedTarget(null)
  }

  async function copyText(value: string, target: 'secret' | 'recovery') {
    try {
      await navigator.clipboard.writeText(value)
      setCopiedTarget(target)
      window.setTimeout(() => setCopiedTarget((cur) => (cur === target ? null : cur)), 2000)
    } catch {
      // Clipboard may be restricted in non-HTTPS contexts
    }
  }

  async function handleMfaSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!mfaStep || mfaStep.kind === 'recovery') return

    const trimmedCode = mfaCode.trim()
    if (!trimmedCode) {
      setMfaError('Enter the 6-digit code from your authenticator app.')
      return
    }

    setMfaError('')
    setMfaSubmitting(true)
    try {
      if (mfaStep.kind === 'verify') {
        await verifyMfa(
          { mfa_challenge: mfaStep.challenge, code: trimmedCode },
          rememberMe,
        )
        navigate(getPostLoginDestination(), { replace: true })
        return
      }

      const enabled = await authService.enableMfa(trimmedCode, mfaStep.enrolmentToken)
      if (enabled.session) {
        if (enabled.recovery_codes.length > 0) {
          setMfaStep({
            kind: 'recovery',
            recoveryCodes: enabled.recovery_codes,
            session: enabled.session,
          })
          return
        }
        await completeMfaSession(enabled.session, rememberMe)
        navigate(getPostLoginDestination(), { replace: true })
        return
      }

      resetToPasswordLogin()
      setSessionMessage('Two-factor authentication is now active. Sign in with your code to continue.')
    } catch (error) {
      setMfaError(
        getErrorMessage(error, 'Invalid or expired verification code. Please try again.'),
      )
    } finally {
      setMfaSubmitting(false)
    }
  }

  async function handleContinueAfterRecovery() {
    if (!mfaStep || mfaStep.kind !== 'recovery') return
    setMfaError('')
    setMfaSubmitting(true)
    try {
      await completeMfaSession(mfaStep.session, rememberMe)
      navigate(getPostLoginDestination(), { replace: true })
    } catch (error) {
      setMfaError(
        getErrorMessage(error, 'Unable to finalize sign-in. Please log in again.'),
      )
    } finally {
      setMfaSubmitting(false)
    }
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
      const result = await authenticate({ login: login.trim(), password }, rememberMe)
      if (result.status === 'mfa_required') {
        await beginMfaFlow(result.mfa)
        return
      }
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
      const result = await authenticate({ login: preset.login, password: preset.password }, true)
      if (result.status === 'mfa_required') {
        await beginMfaFlow(result.mfa)
        return
      }
      navigate(getPostLoginDestination(), { replace: true })
    } catch (error) {
      setServerError(
        getErrorMessage(error, 'We could not sign you in with that workspace preset.'),
      )
    } finally {
      setQuickRoleLoading(null)
    }
  }

  if (mfaStep) {
    const shellTitle =
      mfaStep.kind === 'enrol'
        ? 'Set up two-factor auth'
        : mfaStep.kind === 'recovery'
          ? 'Save recovery codes'
          : 'Two-step verification'
    const shellSubtitle =
      mfaStep.kind === 'enrol'
        ? 'Scan the QR code in your authenticator app and enter the 6-digit code to continue.'
        : mfaStep.kind === 'recovery'
          ? 'Store these single-use recovery codes somewhere safe before opening your dashboard.'
          : `Enter the 6-digit authenticator or recovery code for ${login.trim() || 'your account'}.`

    return (
      <AuthShell activeTab="login" title={shellTitle} subtitle={shellSubtitle}>
        {mfaStep.kind === 'recovery' ? (
          <div className="space-y-4">
            {mfaError && <Alert variant="error">{mfaError}</Alert>}
            <Alert variant="warning">
              These recovery codes are shown only once. Each code can be used once if you lose access to your authenticator app.
            </Alert>
            <div className="grid grid-cols-2 gap-2 rounded-lg border border-border bg-surface p-3.5 font-mono text-xs font-semibold text-foreground-strong">
              {mfaStep.recoveryCodes.map((code) => (
                <div
                  key={code}
                  className="rounded border border-border/70 bg-card px-2.5 py-1.5 text-center tracking-wider"
                >
                  {code}
                </div>
              ))}
            </div>
            <div className="flex flex-col gap-2.5 pt-1 sm:flex-row">
              <Button
                type="button"
                variant="outline"
                className="h-11 flex-1 text-sm"
                onClick={() =>
                  void copyText(mfaStep.recoveryCodes.join('\n'), 'recovery')
                }
              >
                {copiedTarget === 'recovery' ? (
                  <>
                    <Check size={15} className="mr-1.5 text-primary" />
                    Copied codes
                  </>
                ) : (
                  <>
                    <Copy size={15} className="mr-1.5" />
                    Copy all codes
                  </>
                )}
              </Button>
              <Button
                type="button"
                className="h-11 flex-1 text-sm"
                loading={mfaSubmitting}
                onClick={() => void handleContinueAfterRecovery()}
              >
                <span>Continue to dashboard</span>
                <ArrowRight size={15} className="ml-1.5" />
              </Button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleMfaSubmit} className="space-y-5" noValidate>
            {mfaError && <Alert variant="error">{mfaError}</Alert>}

            {mfaStep.kind === 'enrol' && (
              <div className="space-y-3 rounded-lg border border-border bg-surface p-4">
                {mfaStep.setupLoading ? (
                  <p className="py-6 text-center text-xs text-muted">
                    Generating authenticator setup QR code...
                  </p>
                ) : mfaStep.setup ? (
                  <div className="flex flex-col items-center gap-3 text-center">
                    <div className="rounded-lg border border-border bg-white p-2.5 shadow-xs">
                      <img
                        src={mfaStep.setup.qr_svg_data_uri}
                        alt="Authenticator QR code"
                        className="h-44 w-44"
                      />
                    </div>
                    <div className="w-full space-y-1.5 text-left">
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">
                        Manual setup key
                      </p>
                      <div className="flex items-center gap-2 rounded-md border border-border bg-card px-2.5 py-1.5">
                        <code className="flex-1 break-all font-mono text-xs font-semibold text-foreground-strong">
                          {mfaStep.setup.secret}
                        </code>
                        <button
                          type="button"
                          onClick={() => void copyText(mfaStep.setup!.secret, 'secret')}
                          className="inline-flex shrink-0 items-center gap-1 rounded px-2 py-1 text-xs font-semibold text-primary hover:bg-primary-soft/40"
                        >
                          {copiedTarget === 'secret' ? (
                            <>
                              <Check size={13} />
                              Copied
                            </>
                          ) : (
                            <>
                              <Copy size={13} />
                              Copy
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col items-center gap-2.5 py-4 text-center">
                    <p className="text-xs text-muted">
                      Could not load authenticator QR setup.
                    </p>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => void loadMfaSetup(mfaStep.enrolmentToken)}
                    >
                      <RefreshCw size={13} className="mr-1.5" />
                      Retry setup
                    </Button>
                  </div>
                )}
              </div>
            )}

            <FormField
              label={
                mfaStep.kind === 'enrol'
                  ? '6-digit code from authenticator app'
                  : 'Verification or recovery code'
              }
              htmlFor="mfa-code"
            >
              <div className="relative">
                {mfaStep.kind === 'enrol' ? (
                  <ShieldCheck
                    size={16}
                    className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted"
                    aria-hidden="true"
                  />
                ) : (
                  <KeyRound
                    size={16}
                    className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted"
                    aria-hidden="true"
                  />
                )}
                <Input
                  id="mfa-code"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  autoFocus
                  placeholder={mfaStep.kind === 'enrol' ? '123456' : '123456 or recovery code'}
                  value={mfaCode}
                  onChange={(event) => {
                    setMfaCode(event.target.value)
                    setMfaError('')
                  }}
                  className="h-11 pl-10 pr-3.5 font-mono tracking-wider"
                />
              </div>
            </FormField>

            <div className="space-y-2.5 pt-1">
              <Button
                type="submit"
                className="h-11 w-full text-sm"
                loading={mfaSubmitting}
                disabled={mfaStep.kind === 'enrol' && !mfaStep.setup}
              >
                <span>
                  {mfaStep.kind === 'enrol' ? 'Verify & enable 2FA' : 'Verify & sign in'}
                </span>
                <ArrowRight size={15} className="ml-1.5" aria-hidden="true" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                className="h-10 w-full text-xs text-muted"
                onClick={resetToPasswordLogin}
                disabled={mfaSubmitting}
              >
                <ArrowLeft size={14} className="mr-1.5" />
                Back to password login
              </Button>
            </div>
          </form>
        )}
      </AuthShell>
    )
  }

  return (
    <AuthShell
      activeTab="login"
      title="Login"
      subtitle="Sign in with your email or mobile number."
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

        <p className="border-t border-border pt-5 text-center text-xs text-muted">
          New here?{' '}
          <Link
            to={ROUTES.SIGNUP}
            className="font-semibold text-primary hover:text-primary-dark"
          >
            Create a profile
          </Link>
        </p>
      </form>
    </AuthShell>
  )
}