import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowRight, Eye, EyeOff, KeyRound } from 'lucide-react'
import { AuthShell } from '@/components/auth/AuthShell'
import { IndividualSignupFlow } from '@/components/auth/IndividualSignupFlow'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { FormField } from '@/components/ui/FormField'
import { Input } from '@/components/ui/Input'
import { ROUTES } from '@/lib/constants'
import { clearAuthStorage } from '@/lib/storage'
import { authService } from '@/services/auth.service'

interface SignupPageProps {
  defaultMode?: 'invite' | 'b2b' | 'indiv'
}

export function SignupPage({ defaultMode: initialDefaultMode }: SignupPageProps) {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()

  const urlMode = searchParams.get('mode') as 'invite' | 'b2b' | 'indiv' | null
  const activeMode: 'invite' | 'indiv' =
    urlMode === 'indiv' || (!urlMode && initialDefaultMode === 'indiv') ? 'indiv' : 'invite'

  useEffect(() => {
    if (urlMode === 'b2b' || initialDefaultMode === 'b2b') {
      navigate(ROUTES.REQUEST_ACCESS, { replace: true })
    }
  }, [initialDefaultMode, navigate, urlMode])

  // Activate Invite form state
  const [inviteCode, setInviteCode] = useState('')
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)

  const [errors, setErrors] = useState<Record<string, string>>({})
  const [formMessage, setFormMessage] = useState('')
  const [formSuccess, setFormSuccess] = useState('')
  const [isLoading, setIsLoading] = useState(false)

  function isValidEmail(value: string) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
  }

  async function handleInviteSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setFormMessage('')
    setFormSuccess('')

    const nextErrors: Record<string, string> = {}
    if (!inviteCode.trim()) nextErrors.inviteCode = 'Enter your invite or cohort code.'
    if (!fullName.trim()) nextErrors.fullName = 'Enter your full name.'
    if (!email.trim()) nextErrors.email = 'Enter your email address.'
    else if (!isValidEmail(email.trim())) nextErrors.email = 'Enter a valid email address.'
    if (!password) nextErrors.password = 'Enter your password.'
    else if (password.length < 6) nextErrors.password = 'Password must be at least 6 characters.'
    if (!confirmPassword) nextErrors.confirmPassword = 'Confirm your password.'
    else if (confirmPassword !== password) nextErrors.confirmPassword = 'Passwords do not match.'

    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return

    setIsLoading(true)
    try {
      await authService.login({
        login: email.trim().toLowerCase(),
        password,
      })
      clearAuthStorage()
      setFormSuccess('Your account is provisioned. Redirecting to Sign In...')
      window.setTimeout(() => {
        navigate(ROUTES.LOGIN)
      }, 700)
    } catch {
      setFormMessage(
        'This account could not be verified. Confirm your organization has provisioned your email, then try signing in.',
      )
    } finally {
      setIsLoading(false)
    }
  }

  if (activeMode === 'indiv') {
    return (
      <AuthShell
        activeTab="individual"
        title="Create individual account"
        subtitle="Sign up, verify your email, and set up your exam profile."
        maxWidthClass="max-w-[580px]"
      >
        <IndividualSignupFlow />
      </AuthShell>
    )
  }

  return (
    <AuthShell
      activeTab="invite"
      title="Activate your invite"
      subtitle="Join your organization using the invite or cohort code shared by your admin."
      maxWidthClass="max-w-[560px]"
    >
      <form onSubmit={(e) => void handleInviteSubmit(e)} className="space-y-5" noValidate>
        {formMessage && <Alert variant="error">{formMessage}</Alert>}
        {formSuccess && <Alert variant="success">{formSuccess}</Alert>}

        <FormField
          label="Invite or cohort code *"
          htmlFor="inviteCode"
          error={errors.inviteCode}
        >
          <div className="relative">
            <KeyRound
              size={16}
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted"
              aria-hidden="true"
            />
            <Input
              id="inviteCode"
              type="text"
              autoComplete="off"
              placeholder="e.g. DPA-2026-COHORT"
              value={inviteCode}
              onChange={(event) => {
                setInviteCode(event.target.value)
                setErrors((prev) => ({ ...prev, inviteCode: '' }))
              }}
              className="h-11 pl-10 pr-3.5 font-mono text-sm tracking-wide"
            />
          </div>
        </FormField>

        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Full name *" htmlFor="fullName" error={errors.fullName}>
            <Input
              id="fullName"
              type="text"
              autoComplete="name"
              placeholder="Your full name"
              value={fullName}
              onChange={(event) => {
                setFullName(event.target.value)
                setErrors((prev) => ({ ...prev, fullName: '' }))
              }}
              className="h-11 px-3.5"
            />
          </FormField>

          <FormField label="Email address *" htmlFor="email" error={errors.email}>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              placeholder="you@organization.edu"
              value={email}
              onChange={(event) => {
                setEmail(event.target.value)
                setErrors((prev) => ({ ...prev, email: '' }))
              }}
              className="h-11 px-3.5"
            />
          </FormField>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Password *" htmlFor="password" error={errors.password}>
            <div className="relative">
              <Input
                id="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                placeholder="Min. 6 characters"
                value={password}
                onChange={(event) => {
                  setPassword(event.target.value)
                  setErrors((prev) => ({ ...prev, password: '' }))
                }}
                className="h-11 pl-3.5 pr-10"
              />
              <button
                type="button"
                onClick={() => setShowPassword((current) => !current)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-foreground-strong"
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </FormField>

          <FormField
            label="Confirm password *"
            htmlFor="confirmPassword"
            error={errors.confirmPassword}
          >
            <div className="relative">
              <Input
                id="confirmPassword"
                type={showConfirmPassword ? 'text' : 'password'}
                autoComplete="new-password"
                placeholder="Re-enter password"
                value={confirmPassword}
                onChange={(event) => {
                  setConfirmPassword(event.target.value)
                  setErrors((prev) => ({ ...prev, confirmPassword: '' }))
                }}
                className="h-11 pl-3.5 pr-10"
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword((current) => !current)}
                aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-foreground-strong"
              >
                {showConfirmPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </FormField>
        </div>

        <div className="pt-2">
          <Button type="submit" className="h-11 w-full text-sm" loading={isLoading}>
            <span>Activate account</span>
            <ArrowRight size={15} className="ml-1.5" aria-hidden="true" />
          </Button>
        </div>

        <p className="border-t border-border pt-5 text-center text-xs text-muted">
          Already activated?{' '}
          <Link to={ROUTES.LOGIN} className="font-semibold text-primary hover:text-primary-dark">
            Sign in
          </Link>
        </p>
      </form>
    </AuthShell>
  )
}
