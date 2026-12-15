import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, CheckCircle2, Mail } from 'lucide-react'
import { AuthShell } from '@/components/auth/AuthShell'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { FormField } from '@/components/ui/FormField'
import { Input } from '@/components/ui/Input'
import { ROUTES } from '@/lib/constants'
import { getErrorMessage, getFieldErrors } from '@/lib/axios'
import { authService } from '@/services/auth.service'

export function ForgotPasswordPage() {
  useEffect(() => {
    const previousTitle = document.title
    document.title = 'Forgot Password — Heftin Academy'
    return () => {
      document.title = previousTitle
    }
  }, [])

  const [email, setEmail] = useState('')
  const [error, setError] = useState('')
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [serverError, setServerError] = useState('')
  const [success, setSuccess] = useState(false)
  const [previewResetUrl, setPreviewResetUrl] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setFieldErrors({})
    setServerError('')
    setSuccess(false)
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
      setError('Enter a valid email address.')
      return
    }
    setIsSubmitting(true)
    try {
      const response = await authService.forgotPassword({ email: email.trim() })
      setPreviewResetUrl(response.preview_reset_url ?? '')
      setSuccess(true)
    } catch (requestError) {
      setServerError(getErrorMessage(requestError, 'We could not send the reset email. Please try again.'))
      const errors = getFieldErrors(requestError)
      if (errors.login && !errors.email) errors.email = errors.login
      setFieldErrors(errors)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <AuthShell
      title={success ? 'Check your inbox' : 'Reset your password'}
      subtitle={
        success
          ? 'If an account matches that email, a password reset link is on its way.'
          : 'Enter your account email and we will send you a reset link.'
      }
      maxWidthClass="max-w-[460px]"
    >
      {success ? (
        <div className="space-y-4 pt-2 text-center" role="status">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-primary-soft text-primary-dark">
            <CheckCircle2 size={24} aria-hidden="true" />
          </div>
          {previewResetUrl && (
            <Link
              to={previewResetUrl}
              className="inline-flex h-11 w-full items-center justify-center rounded-control bg-primary px-4 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary-dark"
            >
              Open reset password link
            </Link>
          )}
          <Link
            to={ROUTES.LOGIN}
            className={
              previewResetUrl
                ? 'inline-flex h-11 w-full items-center justify-center rounded-control border border-border bg-card px-4 text-sm font-semibold text-foreground-strong transition-colors hover:bg-surface'
                : 'inline-flex h-11 w-full items-center justify-center rounded-control bg-primary px-4 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary-dark'
            }
          >
            Back to sign in
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-5" noValidate>
          {serverError && <Alert variant="error">{serverError}</Alert>}

          <FormField label="Email address" htmlFor="email" error={error || fieldErrors.email}>
            <div className="relative">
              <Mail
                size={16}
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted"
                aria-hidden="true"
              />
              <Input
                id="email"
                type="email"
                autoComplete="email"
                required
                placeholder="you@example.com"
                value={email}
                onChange={(event) => {
                  setEmail(event.target.value)
                  setError('')
                  setFieldErrors((current) => ({ ...current, email: '' }))
                }}
                className="h-11 pl-10 pr-3.5"
              />
            </div>
          </FormField>

          <Button type="submit" className="h-11 w-full text-sm" loading={isSubmitting}>
            <span>Send reset link</span>
            <ArrowRight size={15} className="ml-1.5" aria-hidden="true" />
          </Button>

          <p className="border-t border-border pt-5 text-center text-xs text-muted">
            Remembered your password?{' '}
            <Link to={ROUTES.LOGIN} className="font-semibold text-primary hover:text-primary-dark">
              Back to sign in
            </Link>
          </p>
        </form>
      )}
    </AuthShell>
  )
}