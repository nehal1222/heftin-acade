import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeft, Check, Eye, EyeOff, KeyRound, LogOut, ShieldAlert } from 'lucide-react'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { FormField } from '@/components/ui/FormField'
import { Input } from '@/components/ui/Input'
import { useAuth } from '@/contexts/useAuth'
import { ACADEMY_ROUTES } from '@/lib/academy-routes'
import { getErrorMessage, getFieldErrors } from '@/lib/axios'
import { ROUTES } from '@/lib/constants'
import { getPasswordChangeState } from '@/lib/password-change'
import { authService } from '@/services/auth.service'
import { AppLayout } from '@/layouts/AppLayout'

export function ChangePasswordPage() {
  const navigate = useNavigate()
  const { user, passwordChangeRequired, reloadMe, clearPasswordChangeRequired, logout } = useAuth()
  const isForced =
    passwordChangeRequired || getPasswordChangeState(user) === 'overdue'

  const [form, setForm] = useState({ current_password: '', new_password: '', confirm: '' })
  const [showCurrent, setShowCurrent] = useState(false)
  const [showNew, setShowNew] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const redirectTimerRef = useRef<number | null>(null)

  useEffect(() => {
    return () => {
      if (redirectTimerRef.current !== null) {
        window.clearTimeout(redirectTimerRef.current)
      }
    }
  }, [])

  const rules = useMemo(
    () => [
      { label: 'At least 8 characters', passed: form.new_password.length >= 8 },
      { label: 'Contains a letter and a number', passed: /[A-Za-z]/.test(form.new_password) && /\d/.test(form.new_password) },
      {
        label: 'Different from current password',
        passed:
          form.new_password.length > 0 &&
          form.new_password !== form.current_password,
      },
      {
        label: 'Confirmation matches new password',
        passed: form.confirm.length > 0 && form.new_password === form.confirm,
      },
    ],
    [form.current_password, form.new_password, form.confirm],
  )

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setSuccess('')
    setFieldErrors({})

    if (form.new_password.length < 8) {
      setFieldErrors({ new_password: 'Password must be at least 8 characters long.' })
      return
    }
    if (form.new_password === form.current_password) {
      setFieldErrors({ new_password: 'New password must be different from your current password.' })
      return
    }
    if (form.new_password !== form.confirm) {
      setFieldErrors({ confirm: 'Passwords do not match.' })
      return
    }

    setSubmitting(true)
    try {
      await authService.changePassword({
        current_password: form.current_password,
        new_password: form.new_password,
      })
      const reloadedUser = await reloadMe()
      if (reloadedUser) {
        clearPasswordChangeRequired()
        setSuccess(
          isForced
            ? 'Password updated. Redirecting to your workspace...'
            : 'Password changed successfully. Returning to My Profile...',
        )
        redirectTimerRef.current = window.setTimeout(
          () => navigate(isForced ? ROUTES.DASHBOARD : ACADEMY_ROUTES.SETTINGS, { replace: true }),
          600,
        )
      } else {
        setError(
          'Your password was updated, but your session could not be verified. Please refresh or sign in again.',
        )
      }
    } catch (err) {
      setFieldErrors(getFieldErrors(err))
      setError(getErrorMessage(err, 'Unable to change your password.'))
    } finally {
      setSubmitting(false)
    }
  }

  const formCard = (
    <Card className="w-full space-y-6 p-6 sm:p-8">
      <div className="space-y-3">
        {!isForced && (
          <Link
            to={ACADEMY_ROUTES.SETTINGS}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline"
          >
            <ArrowLeft size={13} aria-hidden="true" />
            Back to My Profile
          </Link>
        )}
        <div className="flex items-start gap-3.5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-control bg-primary-soft text-primary-dark">
            <KeyRound size={19} aria-hidden="true" />
          </div>
          <div className="space-y-1">
            <h1 className="text-xl font-semibold text-foreground-strong">
              {isForced ? 'Password update required' : 'Change password'}
            </h1>
            <p className="text-sm leading-relaxed text-muted">
              {isForced
                ? 'Your temporary password has expired or your administrator requires a password reset before you can access the workspace.'
                : `Update the sign-in password for ${user?.email ?? 'your account'}.`}
            </p>
          </div>
        </div>
      </div>

      {isForced && (
        <Alert variant="warning">
          <div className="flex items-start gap-2.5">
            <ShieldAlert size={16} className="mt-0.5 shrink-0" />
            <span>
              Workspace access is paused until you set a new password for{' '}
              <strong>{user?.email ?? 'your account'}</strong>.
            </span>
          </div>
        </Alert>
      )}

      {error && <Alert variant="error">{error}</Alert>}
      {success && <Alert variant="success">{success}</Alert>}

      <form className="space-y-5" onSubmit={(event) => void handleSubmit(event)}>
        <FormField
          label="Current password"
          htmlFor="current_password"
          error={fieldErrors.current_password}
        >
          <div className="relative">
            <Input
              id="current_password"
              type={showCurrent ? 'text' : 'password'}
              autoComplete="current-password"
              value={form.current_password}
              onChange={(event) =>
                setForm((current) => ({ ...current, current_password: event.target.value }))
              }
              className="pr-10"
              required
            />
            <button
              type="button"
              onClick={() => setShowCurrent((v) => !v)}
              aria-label={showCurrent ? 'Hide current password' : 'Show current password'}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-foreground"
            >
              {showCurrent ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
        </FormField>

        <FormField label="New password" htmlFor="new_password" error={fieldErrors.new_password}>
          <div className="relative">
            <Input
              id="new_password"
              type={showNew ? 'text' : 'password'}
              autoComplete="new-password"
              value={form.new_password}
              onChange={(event) =>
                setForm((current) => ({ ...current, new_password: event.target.value }))
              }
              className="pr-10"
              required
            />
            <button
              type="button"
              onClick={() => setShowNew((v) => !v)}
              aria-label={showNew ? 'Hide new password' : 'Show new password'}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-foreground"
            >
              {showNew ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
        </FormField>

        <FormField label="Confirm new password" htmlFor="confirm" error={fieldErrors.confirm}>
          <div className="relative">
            <Input
              id="confirm"
              type={showConfirm ? 'text' : 'password'}
              autoComplete="new-password"
              value={form.confirm}
              onChange={(event) =>
                setForm((current) => ({ ...current, confirm: event.target.value }))
              }
              className="pr-10"
              required
            />
            <button
              type="button"
              onClick={() => setShowConfirm((v) => !v)}
              aria-label={showConfirm ? 'Hide confirm password' : 'Show confirm password'}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-foreground"
            >
              {showConfirm ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
        </FormField>

        <ul className="space-y-2.5 rounded-control border border-border bg-surface p-4 text-xs">
          {rules.map((rule) => (
            <li
              key={rule.label}
              className={`flex items-center gap-2.5 ${
                rule.passed ? 'font-medium text-emerald-700' : 'text-muted'
              }`}
            >
              <Check
                size={14}
                className={rule.passed ? 'text-emerald-600' : 'opacity-30'}
                aria-hidden="true"
              />
              <span>{rule.label}</span>
            </li>
          ))}
        </ul>

        <div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row sm:justify-end">
          {!isForced && (
            <Button
              type="button"
              variant="outline"
              onClick={() => navigate(ACADEMY_ROUTES.SETTINGS)}
            >
              Cancel
            </Button>
          )}
          <Button type="submit" className={isForced ? 'w-full' : ''} loading={submitting}>
            {isForced ? 'Update password & continue' : 'Change password'}
          </Button>
        </div>
      </form>
    </Card>
  )

  if (isForced) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center bg-surface px-5 py-12">
        <div className="mb-8 flex w-full max-w-lg items-center justify-between">
          <div className="flex items-center gap-2.5">
            <img src="/heftin-logo.png" alt="Heftin Academy" className="h-8 w-auto" />
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void logout().then(() => navigate(ROUTES.LOGIN, { replace: true }))}
          >
            <LogOut size={14} className="mr-1.5" />
            Sign out
          </Button>
        </div>
        <div className="w-full max-w-lg">{formCard}</div>
      </main>
    )
  }

  return (
    <AppLayout>
      <div className="mx-auto flex min-h-full max-w-xl items-center justify-center py-8 sm:py-12">
        {formCard}
      </div>
    </AppLayout>
  )
}
