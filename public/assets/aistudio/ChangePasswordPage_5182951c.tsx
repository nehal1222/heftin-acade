import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { FormField } from '@/components/ui/FormField'
import { Input } from '@/components/ui/Input'
import { useAuth } from '@/contexts/useAuth'
import { getErrorMessage, getFieldErrors } from '@/lib/axios'
import { ROUTES } from '@/lib/constants'
import { authService } from '@/services/auth.service'
import { AppLayout } from '@/layouts/AppLayout'

export function ChangePasswordPage() {
  const navigate = useNavigate()
  const { reloadMe, clearPasswordChangeRequired } = useAuth()
  const [form, setForm] = useState({ current_password: '', new_password: '', confirm: '' })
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

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setSuccess('')
    setFieldErrors({})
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
        setSuccess('Password changed successfully.')
        redirectTimerRef.current = window.setTimeout(
          () => navigate(ROUTES.DASHBOARD, { replace: true }),
          500,
        )
      } else {
        setError('Your password was updated, but your session could not be verified. Please refresh or sign in again.')
      }
    } catch (err) {
      setFieldErrors(getFieldErrors(err))
      setError(getErrorMessage(err, 'Unable to change your password.'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AppLayout>
      <div className="mx-auto flex min-h-full max-w-lg items-center justify-center py-8">
        <Card className="w-full space-y-5">
        <div>
          <h1 className="text-2xl font-semibold text-foreground-strong">Change password</h1>
          <p className="mt-1 text-sm text-muted">Update your password to keep using Heftin Academy.</p>
        </div>
        {error && <Alert variant="error">{error}</Alert>}
        {success && <Alert variant="success">{success}</Alert>}
        <form className="space-y-4" onSubmit={(event) => void handleSubmit(event)}>
          <FormField label="Current password" htmlFor="current_password" error={fieldErrors.current_password}>
            <Input id="current_password" type="password" autoComplete="current-password" value={form.current_password} onChange={(event) => setForm((current) => ({ ...current, current_password: event.target.value }))} required />
          </FormField>
          <FormField label="New password" htmlFor="new_password" error={fieldErrors.new_password}>
            <Input id="new_password" type="password" autoComplete="new-password" value={form.new_password} onChange={(event) => setForm((current) => ({ ...current, new_password: event.target.value }))} required />
          </FormField>
          <FormField label="Confirm new password" htmlFor="confirm" error={fieldErrors.confirm}>
            <Input id="confirm" type="password" autoComplete="new-password" value={form.confirm} onChange={(event) => setForm((current) => ({ ...current, confirm: event.target.value }))} required />
          </FormField>
          <Button type="submit" className="w-full" loading={submitting}>Change password</Button>
        </form>
        </Card>
      </div>
    </AppLayout>
  )
}
