import api from '@/lib/axios'
import { extractPagedItems, unwrapApiData } from '@/lib/api-response'
import { getAccessToken } from '@/lib/storage'
import {
  academyWorkspaceService,
  type AttendanceRecord,
  type AttendanceStatus,
} from '@/services/academy-workspace.service'
import { developmentAuthService } from '@/services/development-auth.service'
import type {
  AttendanceListParams,
  AttendanceSummaryResult,
  MarkAttendanceIn,
} from '@/types/attendance'

function isDevSession(): boolean {
  return (
    typeof window !== 'undefined' &&
    developmentAuthService.shouldUseLocalStore(getAccessToken())
  )
}

function normalizeStatus(value: unknown): AttendanceStatus {
  if (typeof value !== 'string') return 'present'
  const lower = value.trim().toLowerCase()
  if (lower === 'absent' || lower === 'late') return lower
  return 'present'
}

export function normalizeAttendanceRecord(raw: unknown, index = 0): AttendanceRecord | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  const studentObj = r.student && typeof r.student === 'object' && !Array.isArray(r.student) ? (r.student as Record<string, unknown>) : null
  const batchObj = r.batch && typeof r.batch === 'object' && !Array.isArray(r.batch) ? (r.batch as Record<string, unknown>) : null

  const batchId = (typeof r.batch_id === 'string' && r.batch_id) || (typeof r.batchId === 'string' && r.batchId) || (batchObj && typeof batchObj.id === 'string' && batchObj.id) || ''
  const studentId = (typeof r.student_id === 'string' && r.student_id) || (typeof r.studentId === 'string' && r.studentId) || (studentObj && typeof studentObj.id === 'string' && studentObj.id) || ''
  const dateRaw = r.date ?? r.session_date ?? r.attendance_date
  const date = typeof dateRaw === 'string' && dateRaw.trim() ? dateRaw.trim().slice(0, 10) : new Date().toISOString().slice(0, 10)
  const id = (typeof r.id === 'string' && r.id) || (typeof r.attendance_id === 'string' && r.attendance_id) || `att-${batchId || 'batch'}-${studentId || index}-${date}`
  const studentEmail = (typeof r.student_email === 'string' && r.student_email.trim()) || (typeof r.studentEmail === 'string' && r.studentEmail.trim()) || (studentObj && typeof studentObj.email === 'string' && studentObj.email.trim()) || ''
  const studentName = (typeof r.student_name === 'string' && r.student_name.trim()) || (typeof r.studentName === 'string' && r.studentName.trim()) || (studentObj && typeof studentObj.full_name === 'string' && studentObj.full_name.trim()) || (studentObj && typeof studentObj.display_name === 'string' && studentObj.display_name.trim()) || studentEmail || 'Learner'
  const batchName = (typeof r.batch_name === 'string' && r.batch_name.trim()) || (typeof r.batchName === 'string' && r.batchName.trim()) || (batchObj && typeof batchObj.name === 'string' && batchObj.name.trim()) || 'Cohort Batch'
  const sessionLabel = (typeof r.session_label === 'string' && r.session_label.trim()) || (typeof r.sessionLabel === 'string' && r.sessionLabel.trim()) || (typeof r.topic === 'string' && r.topic.trim()) || 'Cohort Session'
  const markedBy = (typeof r.marked_by_name === 'string' && r.marked_by_name.trim()) || (typeof r.marked_by === 'string' && r.marked_by.trim()) || (typeof r.markedBy === 'string' && r.markedBy.trim()) || 'Instructor'
  const noteRaw = r.note ?? r.remarks
  const note = typeof noteRaw === 'string' && noteRaw.trim() ? noteRaw.trim() : undefined
  const orgId = (typeof r.organization_id === 'string' && r.organization_id) || (typeof r.org_id === 'string' && r.org_id) || (typeof r.orgId === 'string' && r.orgId) || ''

  return {
    id,
    orgId,
    batchId,
    batchName,
    studentId,
    studentEmail,
    studentName,
    date,
    sessionLabel,
    status: normalizeStatus(r.status),
    markedBy,
    note,
    updatedAt: (typeof r.updated_at === 'string' && r.updated_at) || (typeof r.updatedAt === 'string' && r.updatedAt) || new Date().toISOString(),
  }
}

function sanitizeParams(params?: AttendanceListParams): Record<string, unknown> | undefined {
  if (!params) return undefined
  const clean: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '' || value === 'all') continue
    clean[key] = value
  }
  return Object.keys(clean).length > 0 ? clean : undefined
}

function extractAttendanceArray(data: unknown): unknown[] {
  const unwrapped = unwrapApiData<unknown>(data)
  if (Array.isArray(unwrapped)) return unwrapped
  if (unwrapped && typeof unwrapped === 'object') {
    const obj = unwrapped as Record<string, unknown>
    if (Array.isArray(obj.attendance)) return obj.attendance
    if (Array.isArray(obj.records)) return obj.records
    if (Array.isArray(obj.entries)) return obj.entries
    if (Array.isArray(obj.items)) return obj.items
    if (Array.isArray(obj.results)) return obj.results
  }
  return extractPagedItems<unknown>(data).items
}

export function summarizeAttendance(records: AttendanceRecord[]): AttendanceSummaryResult {
  const present = records.filter((r) => r.status === 'present').length
  const late = records.filter((r) => r.status === 'late').length
  const absent = records.filter((r) => r.status === 'absent').length
  const totalSessions = records.length
  const attendanceRate = totalSessions > 0 ? Math.round(((present + late * 0.5) / totalSessions) * 100) : 0
  return { totalSessions, present, late, absent, attendanceRate, records }
}

export function getAttendanceRateTone(
  rate: number,
  totalSessions: number,
): { textClass: string; badgeClass: string } {
  if (totalSessions <= 0) {
    return {
      textClass: 'text-muted',
      badgeClass: 'border-border bg-surface text-muted',
    }
  }
  if (rate > 75) {
    return {
      textClass: 'text-emerald-600',
      badgeClass: 'border-emerald-200 bg-emerald-50 text-emerald-700',
    }
  }
  if (rate === 75) {
    return {
      textClass: 'text-orange-600',
      badgeClass: 'border-orange-200 bg-orange-50 text-orange-700',
    }
  }
  return {
    textClass: 'text-red-600',
    badgeClass: 'border-red-200 bg-red-50 text-red-700',
  }
}

export const attendanceService = {
  async listAttendance(params?: AttendanceListParams): Promise<AttendanceRecord[]> {
    if (isDevSession()) {
      let records = academyWorkspaceService.listAttendance({
        batchId: params?.batch_id,
        studentId: params?.student_id,
        date: params?.date,
      })
      if (params?.start_date) records = records.filter((r) => r.date >= params.start_date!)
      if (params?.end_date) records = records.filter((r) => r.date <= params.end_date!)
      if (params?.status && params.status !== 'all') records = records.filter((r) => r.status === params.status)
      return records
    }

    const { data } = await api.get<unknown>('/attendance/', { params: sanitizeParams(params) })
    return extractAttendanceArray(data)
      .map((item, idx) => normalizeAttendanceRecord(item, idx))
      .filter((item): item is AttendanceRecord => item !== null)
      .sort((a, b) => b.date.localeCompare(a.date))
  },

  async markAttendance(
    batchId: string,
    date: string,
    payload: MarkAttendanceIn,
    localMeta?: { orgId?: string; batchName?: string; markedBy?: string },
  ): Promise<AttendanceRecord[]> {
    if (isDevSession()) {
      const updated = academyWorkspaceService.saveBatchAttendance({
        orgId: localMeta?.orgId || 'heftin-academy-test-org',
        batchId,
        batchName: localMeta?.batchName || 'Cohort Batch',
        date,
        sessionLabel: payload.session_label?.trim() || 'Cohort Session',
        markedBy: localMeta?.markedBy || 'Instructor',
        entries: payload.entries.map((entry) => ({
          studentId: entry.student_id,
          studentEmail: entry.student_email ?? '',
          studentName: entry.student_name ?? 'Learner',
          status: entry.status,
          note: entry.note ?? undefined,
        })),
      })
      return updated.filter((r) => r.batchId === batchId)
    }

    const { data } = await api.put<unknown>(
      `/attendance/${encodeURIComponent(batchId)}/${encodeURIComponent(date)}`,
      {
        session_label: payload.session_label?.trim() || undefined,
        entries: payload.entries.map((entry) => ({
          student_id: entry.student_id,
          status: entry.status,
          note: entry.note?.trim() || null,
        })),
      },
    )

    const returned = extractAttendanceArray(data)
      .map((item, idx) => normalizeAttendanceRecord(item, idx))
      .filter((item): item is AttendanceRecord => item !== null)
    return returned.length > 0 ? returned : attendanceService.listAttendance({ batch_id: batchId })
  },

  async getStudentAttendanceSummary(params: {
    studentId?: string | null
    studentEmail?: string | null
  }): Promise<AttendanceSummaryResult> {
    if (isDevSession()) return academyWorkspaceService.getStudentAttendanceSummary(params)
    const records = await attendanceService.listAttendance(params.studentId ? { student_id: params.studentId } : undefined)
    return summarizeAttendance(records)
  },
}