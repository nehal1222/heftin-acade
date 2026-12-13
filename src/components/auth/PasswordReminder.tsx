import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Clock, X } from 'lucide-react'
import { Alert } from '@/components/ui/Alert'
import { useAuth } from '@/contexts/useAuth'
import { ROUTES } from '@/lib/constants'
import { getPasswordChangeHoursLeft, getPasswordChangeState } from '@/lib/password-change'

function dismissStorageKey(userId: string) {
  return `heftin_pwd_reminder_dismissed_${userId}`
}

function readDismissed(userId: string | undefined): boolean {
  if (!userId) return false
  try {
    return sessionStorage.getItem(dismissStorageKey(userId)) === '1'
  } catch {
    return false
  }
}

export function PasswordReminder() {
  const { user } = useAuth()
  const [dismissed, setDismissed] = useState(() => readDismissed(user?.id))

  if (!user || dismissed || getPasswordChangeState(user) !== 'reminder') {
    return null
  }

  const hoursLeft = getPasswordChangeHoursLeft(user)
  const timeText =
    hoursLeft <= 1
      ? 'less than 1 hour'
      : `${hoursLeft} hours`

  function handleDismiss() {
    setDismissed(true)
    if (user?.id) {
      try {
        sessionStorage.setItem(dismissStorageKey(user.id), '1')
      } catch {
        // Ignore sessionStorage restrictions
      }
    }
  }

  return (
    <Alert variant="warning" className="mb-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-sm">
          <Clock size={16} className="shrink-0" aria-hidden="true" />
          <span>
            Your temporary password expires in <strong>{timeText}</strong>. Update it now to avoid losing workspace access.
          </span>
        </div>
        <div className="flex items-center gap-3">
          <Link
            className="inline-flex items-center rounded-control border border-amber-700/30 bg-white/80 px-3 py-1 text-xs font-semibold text-amber-950 transition-colors hover:bg-white"
            to={ROUTES.CHANGE_PASSWORD}
          >
            Change password
          </Link>
          <button
            type="button"
            aria-label="Dismiss password reminder"
            onClick={handleDismiss}
            className="rounded p-0.5 hover:bg-black/5"
          >
            <X size={16} />
          </button>
        </div>
      </div>
    </Alert>
  )
}
