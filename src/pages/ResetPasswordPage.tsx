import { useEffect, useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowRight, CheckCircle2, Eye, EyeOff, Lock } from 'lucide-react'
import { AuthShell } from '@/components/auth/AuthShell'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { FormField } from '@/components/ui/FormField'
import { Input } from '@/components/ui/Input'
import { ROUTES } from '@/lib/constants'
import { getErrorMessage, getFieldErrors } from '@/lib/axios'
import { authService } from '@/services/auth.service'

export function ResetPasswordPage() {
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token') ?? ''
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmation, setShowConfirmation] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [serverError, setServerError] = useState('')
  const [success, setSuccess] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    const previousTitle = document.title
    document.title = 'Reset Password — Heftin Academy'
    return () => {
      document.title = previousTitle
    }
  }, [])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setErrors({})
    setFieldErrors({})
    setServerError('')
    if (!token) {
      setServerError('This reset link is missing its token. Request a new link.')
      return
    }
    if (password.length < 8) {
      setErrors({ password: 'Your password must be at least 8 characters.' })
      return
    }
    if (password !== confirmation) {
      setErrors({ password_confirmation: 'Passwords do not match.' })
      return
    }
    setIsSubmitting(true)
    try {
      await authService.resetPassword({
        token,
        new_password: password,
        password,
        password_confirmation: confirmation,
      })
      setSuccess(true)
    } catch (requestError) {
      setServerError(getErrorMessage(requestError, 'This reset link is invalid or has expired.'))
      const nextErrors = getFieldErrors(requestError)
      if (nextErrors.new_password && !nextErrors.password) {
        nextErrors.password = nextErrors.new_password
      }
      if (nextErrors.confirmation && !nextErrors.password_confirmation) {
        nextErrors.password_confirmation = nextErrors.confirmation
      }
      setFieldErrors(nextErrors)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <AuthShell
      title={success ? 'Password updated' : !token ? 'Reset link unavailable' : 'Choose a new password'}
      subtitle={
        success
          ? 'Your password has been updated. Sign in with your new credentials.'
          : !token
            ? 'This reset link is missing its token. Request a fresh link to continue.'
            : 'Enter a strong password of at least 8 characters.'
      }
      maxWidthClass="max-w-[460px]"
    >
      {success ? (
        <div className="space-y-6 pt-2 text-center" role="status">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-primary-soft text-primary-dark">
            <CheckCircle2 size={24} aria-hidden="true" />
          </div>
          <Link
            to={ROUTES.LOGIN}
            className="inline-flex h-11 w-full items-center justify-center rounded-control bg-primary px-4 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary-dark"
          >
            Continue to sign in
          </Link>
        </div>
      ) : !token ? (
        <Link
          to={ROUTES.FORGOT_PASSWORD}
          className="inline-flex h-11 w-full items-center justify-center rounded-control bg-primary px-4 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary-dark"
        >
          Request a new reset link
        </Link>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-5" noValidate>
          {serverError && <Alert variant="error">{serverError}</Alert>}

          <FormField
            label="New password"
            htmlFor="new-password"
            error={errors.password || fieldErrors.password}
          >
            <div className="relative">
              <Lock
                size={16}
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted"
                aria-hidden="true"
              />
              <Input
                id="new-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                required
                placeholder="Enter new password"
                value={password}
                onChange={(event) => {
                  setPassword(event.target.value)
                  setErrors((current) => ({ ...current, password: '' }))
                  setFieldErrors((current) => ({ ...current, password: '' }))
                }}
                className="h-11 pl-10 pr-10"
              />
              <button
                type="button"
                onClick={() => setShowPassword((visible) => !visible)}
                aria-label={showPassword ? 'Hide new password' : 'Show new password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-foreground-strong"
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </FormField>

          <FormField
            label="Confirm new password"
            htmlFor="password-confirmation"
            error={errors.password_confirmation || fieldErrors.password_confirmation}
          >
            <div className="relative">
              <Lock
                size={16}
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted"
                aria-hidden="true"
              />
              <Input
                id="password-confirmation"
                type={showConfirmation ? 'text' : 'password'}
                autoComplete="new-password"
                required
                placeholder="Re-enter new password"
                value={confirmation}
                onChange={(event) => {
                  setConfirmation(event.target.value)
                  setErrors((current) => ({ ...current, password_confirmation: '' }))
                  setFieldErrors((current) => ({ ...current, password_confirmation: '' }))
                }}
                className="h-11 pl-10 pr-10"
              />
              <button
                type="button"
                onClick={() => setShowConfirmation((visible) => !visible)}
                aria-label={showConfirmation ? 'Hide confirmation password' : 'Show confirmation password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-foreground-strong"
              >
                {showConfirmation ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </FormField>

          <Button type="submit" className="h-11 w-full text-sm" loading={isSubmitting}>
            <span>Reset password</span>
            <ArrowRight size={15} className="ml-1.5" aria-hidden="true" />
          </Button>

          <p className="border-t border-border pt-5 text-center text-xs text-muted">
            <Link to={ROUTES.LOGIN} className="font-semibold text-primary hover:text-primary-dark">
              Back to sign in
            </Link>
          </p>
        </form>
      )}
    </AuthShell>
  )
}