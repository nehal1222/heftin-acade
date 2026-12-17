import { useEffect, useMemo, useState } from 'react'
import { CalendarCheck2, CheckCircle2, Clock, Trash2, Users, XCircle } from 'lucide-react'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { Dialog } from '@/components/ui/Dialog'
import { Input } from '@/components/ui/Input'
import { useAuth } from '@/contexts/useAuth'
import { getErrorMessage } from '@/lib/axios'
import {
  academyWorkspaceService,
  type AttendanceRecord,
  type AttendanceStatus,
} from '@/services/academy-workspace.service'
import { attendanceService } from '@/services/attendance.service'
import type { Batch } from '@/services/batch.service'
import { userService } from '@/services/user.service'
import type { UserSummary } from '@/types/user'

interface BatchAttendanceModalProps {
  open: boolean
  onClose: () => void
  batch: Batch | null
  canMark?: boolean
  onSaved?: () => void
}

type RosterRow = {
  studentId: string
  studentEmail: string
  studentName: string
  status: AttendanceStatus
  note: string
}

const STATUS_META: Record<
  AttendanceStatus,
  { label: string; badgeClass: string }
> = {
  present: {
    label: 'Present',
    badgeClass: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  },
  late: {
    label: 'Late',
    badgeClass: 'border-amber-200 bg-amber-50 text-amber-800',
  },
  absent: {
    label: 'Absent',
    badgeClass: 'border-rose-200 bg-rose-50 text-rose-800',
  },
}

export function BatchAttendanceModal({
  open,
  onClose,
  batch,
  canMark = true,
  onSaved,
}: BatchAttendanceModalProps) {
  const { user, access } = useAuth()
  const today = new Date().toISOString().slice(0, 10)

  const [tab, setTab] = useState<'mark' | 'history'>('mark')
  const [date, setDate] = useState(today)
  const [sessionLabel, setSessionLabel] = useState('Morning GS & Prelims Session')
  const [students, setStudents] = useState<UserSummary[]>([])
  const [rows, setRows] = useState<RosterRow[]>([])
  const [history, setHistory] = useState<AttendanceRecord[]>([])
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open || !batch) return
    let active = true
    setLoading(true)
    setNotice(null)
    setTab(canMark ? 'mark' : 'history')

    async function loadData() {
      try {
        const allUsers = await userService.listUsers()
        if (!active || !batch) return
        const learnerUsers = allUsers.filter(
          (u) =>
            u.status === 'active' &&
            (!u.role || u.role.name === 'student' || u.role.name === 'individual'),
        )
        const rosterSource =
          learnerUsers.length > 0
            ? learnerUsers
            : [
                {
                  id: 'usr-105',
                  email: 'student@heftin.edu',
                  display_name: 'Arjun Kumar',
                  employee_id: null,
                  status: 'active' as const,
                  role: { id: 'role-student', name: 'student', display_name: 'Student' },
                },
                {
                  id: 'usr-106',
                  email: 'priya.sharma@heftin.edu',
                  display_name: 'Priya Sharma',
                  employee_id: null,
                  status: 'active' as const,
                  role: { id: 'role-student', name: 'student', display_name: 'Student' },
                },
              ]
        setStudents(rosterSource)
        const records = await attendanceService.listAttendance({ batch_id: batch.id })
        setHistory(records)
      } finally {
        if (active) setLoading(false)
      }
    }

    void loadData()
    return () => {
      active = false
    }
  }, [open, batch, canMark])

  // Populate roster rows whenever students, date, or history changes
  useEffect(() => {
    if (!batch) return
    const existingForDate = history.filter((r) => r.date === date)
    setRows(
      students.map((student) => {
        const match = existingForDate.find(
          (r) =>
            r.studentId === student.id ||
            r.studentEmail.toLowerCase() === student.email.toLowerCase(),
        )
        return {
          studentId: student.id,
          studentEmail: student.email,
          studentName: student.display_name,
          status: match?.status ?? 'present',
          note: match?.note ?? '',
        }
      }),
    )
  }, [students, date, history, batch])

  const summary = useMemo(() => {
    const present = rows.filter((r) => r.status === 'present').length
    const late = rows.filter((r) => r.status === 'late').length
    const absent = rows.filter((r) => r.status === 'absent').length
    return { present, late, absent, total: rows.length }
  }, [rows])

  function setStatus(studentId: string, status: AttendanceStatus) {
    setRows((prev) =>
      prev.map((row) => (row.studentId === studentId ? { ...row, status } : row)),
    )
  }

  function setNote(studentId: string, note: string) {
    setRows((prev) =>
      prev.map((row) => (row.studentId === studentId ? { ...row, note } : row)),
    )
  }

  function markAll(status: AttendanceStatus) {
    setRows((prev) => prev.map((row) => ({ ...row, status })))
  }

  async function handleSaveAttendance() {
    if (!batch || rows.length === 0 || saving) return
    setSaving(true)
    setError(null)
    setNotice(null)
    try {
      const updated = await attendanceService.markAttendance(
        batch.id,
        date,
        {
          session_label: sessionLabel.trim() || 'Cohort Session',
          entries: rows.map((row) => ({
            student_id: row.studentId,
            student_email: row.studentEmail,
            student_name: row.studentName,
            status: row.status,
            note: row.note.trim() || null,
          })),
        },
        {
          orgId: user?.organization?.id || 'heftin-academy-test-org',
          batchName: batch.name,
          markedBy: user?.full_name || user?.email || 'Instructor',
        },
      )
      setHistory(updated)
      setNotice(`Attendance saved for ${rows.length} learners on ${date}.`)
      onSaved?.()
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to save attendance.'))
    } finally {
      setSaving(false)
    }
  }

  function handleDeleteRecord(recordId: string) {
    if (!batch) return
    const updated = academyWorkspaceService.deleteAttendanceRecord(recordId)
    setHistory(updated.filter((r) => r.batchId === batch.id))
    setNotice('Attendance record deleted.')
    onSaved?.()
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={batch ? `Attendance — ${batch.name}` : 'Batch Attendance'}
      className="max-h-[90vh] max-w-3xl overflow-y-auto"
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
          <div className="flex items-center gap-2">
            {canMark && (
              <Button
                type="button"
                size="sm"
                variant={tab === 'mark' ? 'primary' : 'outline'}
                onClick={() => setTab('mark')}
              >
                <CalendarCheck2 size={14} />
                Mark Attendance
              </Button>
            )}
            <Button
              type="button"
              size="sm"
              variant={tab === 'history' ? 'primary' : 'outline'}
              onClick={() => setTab('history')}
            >
              <Users size={14} />
              Attendance Log ({history.length})
            </Button>
          </div>
          {tab === 'mark' && canMark && (
            <div className="flex items-center gap-1.5 text-xs">
              <span className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
                Present: {summary.present}
              </span>
              <span className="inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">
                Late: {summary.late}
              </span>
              <span className="inline-flex items-center rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-[11px] font-semibold text-rose-800">
                Absent: {summary.absent}
              </span>
            </div>
          )}
        </div>

        {notice && (
          <Alert variant="success" onDismiss={() => setNotice(null)}>
            {notice}
          </Alert>
        )}
        {error && <Alert variant="error" onDismiss={() => setError(null)}>{error}</Alert>}

        {loading ? (
          <p className="py-8 text-center text-sm text-muted">Loading batch roster...</p>
        ) : tab === 'mark' && canMark ? (
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-foreground">
                  Session Date
                </label>
                <Input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-foreground">
                  Session / Topic
                </label>
                <Input
                  value={sessionLabel}
                  onChange={(e) => setSessionLabel(e.target.value)}
                  placeholder="e.g. Indian Polity — Constitutional Bodies"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-muted">
                {rows.length} active learners in cohort roster
              </p>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => markAll('present')}
                >
                  Mark All Present
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => markAll('absent')}
                >
                  Mark All Absent
                </Button>
              </div>
            </div>

            <div className="space-y-2">
              {rows.map((row) => (
                <div
                  key={row.studentId}
                  className="flex flex-col gap-2 rounded-control border border-border bg-surface p-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-foreground-strong">
                      {row.studentName}
                    </p>
                    <p className="text-xs text-muted">{row.studentEmail}</p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {(['present', 'late', 'absent'] as AttendanceStatus[]).map((statusKey) => {
                      const active = row.status === statusKey
                      return (
                        <button
                          key={statusKey}
                          type="button"
                          onClick={() => setStatus(row.studentId, statusKey)}
                          className={`inline-flex items-center gap-1 rounded-control border px-2.5 py-1 text-xs font-semibold capitalize transition-colors ${
                            active
                              ? statusKey === 'present'
                                ? 'border-emerald-500 bg-emerald-50 text-emerald-800'
                                : statusKey === 'late'
                                  ? 'border-amber-500 bg-amber-50 text-amber-800'
                                  : 'border-rose-500 bg-rose-50 text-rose-800'
                              : 'border-border bg-surface-elevated text-muted hover:text-foreground'
                          }`}
                        >
                          {statusKey === 'present' && <CheckCircle2 size={12} />}
                          {statusKey === 'late' && <Clock size={12} />}
                          {statusKey === 'absent' && <XCircle size={12} />}
                          {statusKey}
                        </button>
                      )
                    })}
                    <Input
                      value={row.note}
                      onChange={(e) => setNote(row.studentId, e.target.value)}
                      placeholder="Optional note"
                      className="h-8 w-36 text-xs"
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="flex justify-end gap-2 border-t border-border pt-3">
              <Button type="button" variant="outline" onClick={onClose}>
                Close
              </Button>
              <Button type="button" onClick={() => void handleSaveAttendance()} loading={saving}>
                Save Attendance
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {history.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted">
                No attendance records recorded for this batch yet.
              </p>
            ) : (
              <div className="overflow-x-auto rounded-control border border-border">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-border bg-surface text-muted">
                      <th className="px-3 py-2 font-semibold">Date</th>
                      <th className="px-3 py-2 font-semibold">Learner</th>
                      <th className="px-3 py-2 font-semibold">Session</th>
                      <th className="px-3 py-2 font-semibold">Status</th>
                      <th className="px-3 py-2 font-semibold">Marked By</th>
                      {canMark && <th className="px-3 py-2 text-right font-semibold">Action</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/70">
                    {history.map((record) => {
                      const meta = STATUS_META[record.status]
                      return (
                        <tr key={record.id} className="hover:bg-surface/60">
                          <td className="px-3 py-2 font-mono text-foreground">{record.date}</td>
                          <td className="px-3 py-2">
                            <p className="font-semibold text-foreground-strong">
                              {record.studentName}
                            </p>
                            <p className="text-[11px] text-muted">{record.studentEmail}</p>
                          </td>
                          <td className="px-3 py-2 text-foreground">
                            {record.sessionLabel}
                            {record.note && (
                              <span className="block text-[11px] text-muted">{record.note}</span>
                            )}
                          </td>
                          <td className="px-3 py-2">
                            <span
                              className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold ${meta.badgeClass}`}
                            >
                              {meta.label}
                            </span>
                          </td>
                          <td className="px-3 py-2 text-muted">{record.markedBy}</td>
                          {canMark && (
                            <td className="px-3 py-2 text-right">
                              <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                className="text-danger hover:bg-danger/10"
                                onClick={() => handleDeleteRecord(record.id)}
                                title="Delete attendance record"
                              >
                                <Trash2 size={13} />
                              </Button>
                            </td>
                          )}
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>
    </Dialog>
  )
}