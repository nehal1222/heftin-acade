import { useState } from 'react'
import { Link } from 'react-router-dom'
import { X } from 'lucide-react'
import { Alert } from '@/components/ui/Alert'
import { useAuth } from '@/contexts/useAuth'
import { ROUTES } from '@/lib/constants'
import { getPasswordChangeHoursLeft, getPasswordChangeState } from '@/lib/password-change'

export function PasswordReminder() {
  const { user } = useAuth()
  const [dismissed, setDismissed] = useState(false)

  if (
    !user ||
    dismissed ||
    getPasswordChangeState(user) !== 'reminder'
  ) {
    return null
  }

  return (
    <Alert variant="warning" className="mb-4">
      <div className="flex items-start justify-between gap-3">
        <span>
          Your password expires in {getPasswordChangeHoursLeft(user)} hours.{' '}
          <Link className="font-semibold underline" to={ROUTES.CHANGE_PASSWORD}>
            Change it now
          </Link>.
        </span>
        <button
          type="button"
          aria-label="Dismiss password reminder"
          onClick={() => setDismissed(true)}
        >
          <X size={16} />
        </button>
      </div>
    </Alert>
  )
}
