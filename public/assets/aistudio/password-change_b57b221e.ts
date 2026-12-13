import type { AuthUser } from '@/types/auth'

export type PasswordChangeState = 'none' | 'reminder' | 'overdue'

export function getPasswordChangeState(
  user: Pick<AuthUser, 'must_change_password' | 'password_change_due_at'> | null | undefined,
  now = new Date(),
): PasswordChangeState {
  if (!user?.must_change_password || !user.password_change_due_at) return 'none'
  const due = Date.parse(user.password_change_due_at)
  if (!Number.isFinite(due)) return 'none'
  return due <= now.getTime() ? 'overdue' : 'reminder'
}

export function getPasswordChangeHoursLeft(
  user: Pick<AuthUser, 'must_change_password' | 'password_change_due_at'>,
  now = new Date(),
) {
  const due = Date.parse(user.password_change_due_at ?? '')
  if (!Number.isFinite(due)) return 0
  return Math.max(0, Math.ceil((due - now.getTime()) / 3_600_000))
}
