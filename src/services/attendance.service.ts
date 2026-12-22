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
  AttendanceBatchSessionParams,
  AttendanceCounts,
  AttendanceExportParams,
  AttendanceListParams,
  AttendanceMarkApiPayload,
  AttendanceStudentOut,
  AttendanceSummaryResult,
  ClassAttendanceSummary,
  ClassSummaryParams,
  MarkAttendanceIn,
  MyAttendanceListParams,
  MyAttendancePage,
  MyAttendanceRecord,
  MyAttendanceSummary,
  MyAttendanceSummaryParams,
  MyClassAttendance,
  StudentAttendanceRow,
} from '@/types/attendance'

const ATTENDANCE_THRESHOLD_PERCENT = 75

function isDevSession(): boolean {
  return (
    typeof window !== 'undefined' &&
    developmentAuthService.shouldUseLocalStore(getAccessToken())
  )
}

function normalizeStatus(value: unknown): AttendanceStatus {
  if (typeof value !== 'string') return 'present'
  const lower = value.trim().toLowerCase()
  if (lower === 'absent' || lower === 'late' || lower === 'excused') return lower
  return 'present'
}

function normalizeNullableStatus(value: unknown): AttendanceStatus | null {
  if (typeof value !== 'string' || !value.trim()) return null
  const lower = value.trim().toLowerCase()
  if (lower === 'present' || lower === 'absent' || lower === 'late' || lower === 'excused') {
    return lower
  }
  return null
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null
}

function asString(value: unknown, fallback = ''): string {
  return typeof value === 'string' && value.trim() ? value.trim() : fallback
}

function asNumber(value: unknown, fallback = 0): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback
}

function defaultDateRange(from?: string, to?: string): { dateFrom: string; dateTo: string } {
  const today = new Date()
  const dateTo = to?.trim() || today.toISOString().slice(0, 10)
  const fromDate = new Date(today)
  fromDate.setDate(today.getDate() - 30)
  const dateFrom = from?.trim() || fromDate.toISOString().slice(0, 10)
  return { dateFrom, dateTo }
}

/** D80 formula: percentage = (present + late) / (held - excused) * 100 (1 decimal) */
export function computeD80Counts(
  records: Array<{ status: AttendanceStatus }>,
  heldOverride?: number,
  thresholdPercent = ATTENDANCE_THRESHOLD_PERCENT,
): AttendanceCounts {
  const present = records.filter((r) => r.status === 'present').length
  const late = records.filter((r) => r.status === 'late').length
  const absent = records.filter((r) => r.status === 'absent').length
  const excused = records.filter((r) => r.status === 'excused').length
  const markedTotal = present + late + absent + excused
  const held = typeof heldOverride === 'number' ? Math.max(heldOverride, markedTotal) : markedTotal
  const unmarked = Math.max(0, held - markedTotal)
  const denominator = held - excused
  const percentage =
    denominator > 0
      ? Math.round(((present + late) / denominator) * 1000) / 10
      : null
  const below_threshold = percentage !== null && percentage < thresholdPercent

  return {
    held,
    present,
    late,
    absent,
    excused,
    unmarked,
    percentage,
    below_threshold,
  }
}

export function buildAttendanceMarkPayload(payload: MarkAttendanceIn): AttendanceMarkApiPayload {
  const session =
    payload.session?.trim() ||
    payload.session_label?.trim() ||
    'Cohort Session'
  return {
    session,
    records: payload.entries.map((entry) => ({
      user_id: entry.student_id,
      status: entry.status,
    })),
  }
}

export function normalizeAttendanceRecord(raw: unknown, index = 0): AttendanceRecord | null {
  const r = asRecord(raw)
  if (!r) return null
  const studentObj = asRecord(r.student)
  const batchObj = asRecord(r.batch)

  const batchId =
    asString(r.batch_id) ||
    asString(r.batchId) ||
    (batchObj ? asString(batchObj.id) : '')
  const studentId =
    asString(r.user_id) ||
    asString(r.student_id) ||
    asString(r.studentId) ||
    (studentObj ? asString(studentObj.id) : '')
  const dateRaw = r.session_date ?? r.date ?? r.attendance_date
  const date =
    typeof dateRaw === 'string' && dateRaw.trim()
      ? dateRaw.trim().slice(0, 10)
      : new Date().toISOString().slice(0, 10)
  const id =
    asString(r.record_id) ||
    asString(r.id) ||
    asString(r.attendance_id) ||
    `att-${batchId || 'batch'}-${studentId || index}-${date}`
  const studentEmail =
    asString(r.student_email) ||
    asString(r.studentEmail) ||
    asString(r.employee_id) ||
    (studentObj ? asString(studentObj.email) : '')
  const studentName =
    asString(r.display_name) ||
    asString(r.student_name) ||
    asString(r.studentName) ||
    (studentObj ? asString(studentObj.full_name) || asString(studentObj.display_name) : '') ||
    studentEmail ||
    'Learner'
  const batchName =
    asString(r.batch_name) ||
    asString(r.batchName) ||
    (batchObj ? asString(batchObj.name) : '') ||
    'Cohort Batch'
  const sessionLabel =
    asString(r.session) ||
    asString(r.session_label) ||
    asString(r.sessionLabel) ||
    asString(r.topic) ||
    'Cohort Session'
  const markedBy =
    asString(r.marked_by_name) ||
    asString(r.marked_by) ||
    asString(r.markedBy) ||
    'Instructor'
  const noteRaw = r.note ?? r.remarks
  const note = typeof noteRaw === 'string' && noteRaw.trim() ? noteRaw.trim() : undefined
  const orgId =
    asString(r.organization_id) ||
    asString(r.org_id) ||
    asString(r.orgId)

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
    updatedAt:
      asString(r.marked_at) ||
      asString(r.updated_at) ||
      asString(r.updatedAt) ||
      new Date().toISOString(),
  }
}

export function normalizeAttendanceStudentOut(raw: unknown): AttendanceStudentOut | null {
  const r = asRecord(raw)
  if (!r) return null
  const userId = asString(r.user_id) || asString(r.student_id)
  if (!userId) return null
  return {
    user_id: userId,
    display_name: asString(r.display_name) || asString(r.student_name) || 'Learner',
    employee_id: typeof r.employee_id === 'string' ? r.employee_id : null,
    status: normalizeNullableStatus(r.status),
    marked_at: typeof r.marked_at === 'string' ? r.marked_at : null,
    record_id: typeof r.record_id === 'string' ? r.record_id : typeof r.id === 'string' ? r.id : null,
  }
}

function normalizeCounts(raw: unknown): AttendanceCounts {
  const r = asRecord(raw) ?? {}
  return {
    held: asNumber(r.held),
    present: asNumber(r.present),
    late: asNumber(r.late),
    absent: asNumber(r.absent),
    excused: asNumber(r.excused),
    unmarked: asNumber(r.unmarked),
    percentage: typeof r.percentage === 'number' && Number.isFinite(r.percentage) ? r.percentage : null,
    below_threshold: Boolean(r.below_threshold),
  }
}

function normalizeMyAttendanceRecord(raw: unknown, index = 0): MyAttendanceRecord | null {
  const r = asRecord(raw)
  if (!r) return null
  const id = asString(r.id) || `my-att-${index}`
  return {
    id,
    batch_id: asString(r.batch_id),
    user_id: asString(r.user_id),
    session_date: asString(r.session_date) || asString(r.date),
    session: asString(r.session) || asString(r.session_label) || 'Session',
    status: normalizeStatus(r.status),
    marked_at: asString(r.marked_at) || asString(r.updated_at) || new Date().toISOString(),
    batch_name: asString(r.batch_name) || 'Cohort Batch',
  }
}

function sanitizeParams(params?: object): Record<string, unknown> | undefined {
  if (!params) return undefined
  const clean: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(params as Record<string, unknown>)) {
    if (value === undefined || value === null || value === '' || value === 'all') continue
    clean[key] = value
  }
  return Object.keys(clean).length > 0 ? clean : undefined
}

function extractAttendanceArray(data: unknown): unknown[] {
  const unwrapped = unwrapApiData<unknown>(data)
  if (Array.isArray(unwrapped)) return unwrapped
  const obj = asRecord(unwrapped)
  if (obj) {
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
  const excused = records.filter((r) => r.status === 'excused').length
  const counted = present + late + absent
  const totalSessions = records.length
  const attendanceRate =
    counted > 0 ? Math.round(((present + late * 0.5) / counted) * 100) : 0
  return { totalSessions, present, late, absent, excused, attendanceRate, records }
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

export function triggerBlobDownload(blob: Blob, filename: string): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}

export const attendanceService = {
  /** GET /api/v1/attendance/ - Batch session roster (OpenAPI: batch_id, session, date) */
  async listBatchSessionRoster(
    params: AttendanceBatchSessionParams,
  ): Promise<AttendanceStudentOut[]> {
    if (isDevSession()) {
      const records = academyWorkspaceService.listAttendance({
        batchId: params.batch_id,
        date: params.date,
      })
      const sessionNorm = params.session.trim().toLowerCase()
      return records
        .filter((r) => !sessionNorm || r.sessionLabel.toLowerCase() === sessionNorm)
        .map((r) => ({
          user_id: r.studentId,
          display_name: r.studentName,
          employee_id: null,
          status: r.status,
          marked_at: r.updatedAt,
          record_id: r.id,
        }))
    }

    const { data } = await api.get<unknown>('/attendance/', {
      params: {
        batch_id: params.batch_id,
        session: params.session,
        date: params.date,
      },
    })
    return extractAttendanceArray(data)
      .map(normalizeAttendanceStudentOut)
      .filter((item): item is AttendanceStudentOut => item !== null)
  },

  /** GET /api/v1/attendance/ (when batch+session+date given) or /attendance/me fallback */
  async listAttendance(params?: AttendanceListParams): Promise<AttendanceRecord[]> {
    if (isDevSession()) {
      let records = academyWorkspaceService.listAttendance({
        batchId: params?.batch_id,
        studentId: params?.student_id,
        date: params?.date,
      })
      if (params?.session) {
        const sLower = params.session.trim().toLowerCase()
        records = records.filter((r) => r.sessionLabel.toLowerCase() === sLower)
      }
      if (params?.start_date) records = records.filter((r) => r.date >= params.start_date!)
      if (params?.end_date) records = records.filter((r) => r.date <= params.end_date!)
      if (params?.status && params.status !== 'all') records = records.filter((r) => r.status === params.status)
      return records
    }

    if (params?.batch_id && params?.session && params?.date) {
      const { data } = await api.get<unknown>('/attendance/', {
        params: sanitizeParams({
          batch_id: params.batch_id,
          session: params.session,
          date: params.date,
        }),
      })
      return extractAttendanceArray(data)
        .map((item, idx) =>
          normalizeAttendanceRecord(
            {
              ...(asRecord(item) ?? {}),
              batch_id: params.batch_id,
              session: params.session,
              session_date: params.date,
            },
            idx,
          ),
        )
        .filter((item): item is AttendanceRecord => item !== null && (!asRecord(item)?.status ? true : true))
        .sort((a, b) => b.date.localeCompare(a.date))
    }

    if (params?.batch_id && params?.date) {
      const session = params.session || 'Morning Session'
      const { data } = await api.get<unknown>('/attendance/', {
        params: { batch_id: params.batch_id, session, date: params.date },
      })
      return extractAttendanceArray(data)
        .map((item, idx) =>
          normalizeAttendanceRecord(
            {
              ...(asRecord(item) ?? {}),
              batch_id: params.batch_id,
              session,
              session_date: params.date,
            },
            idx,
          ),
        )
        .filter((item): item is AttendanceRecord => item !== null)
    }

    // Student / generic history fallback uses GET /api/v1/attendance/me
    const myPage = await attendanceService.listMyAttendance({
      batch_id: params?.batch_id,
      from: params?.start_date,
      to: params?.end_date,
      limit: params?.page_size ?? 100,
    })
    return myPage.items.map((item) => ({
      id: item.id,
      orgId: '',
      batchId: item.batch_id,
      batchName: item.batch_name,
      studentId: item.user_id,
      studentEmail: '',
      studentName: 'Learner',
      date: item.session_date,
      sessionLabel: item.session,
      status: item.status,
      markedBy: 'Instructor',
      updatedAt: item.marked_at,
    }))
  },

  /** PUT /api/v1/attendance/{batch_id}/{date} - Mark Attendance */
  async markAttendance(
    batchId: string,
    date: string,
    payload: MarkAttendanceIn,
    localMeta?: { orgId?: string; batchName?: string; markedBy?: string },
  ): Promise<AttendanceRecord[]> {
    const apiPayload = buildAttendanceMarkPayload(payload)

    if (isDevSession()) {
      const updated = academyWorkspaceService.saveBatchAttendance({
        orgId: localMeta?.orgId || 'heftin-academy-test-org',
        batchId,
        batchName: localMeta?.batchName || 'Cohort Batch',
        date,
        sessionLabel: apiPayload.session,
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
      apiPayload,
    )

    const returned = extractAttendanceArray(data)
      .map((item, idx) => normalizeAttendanceRecord(item, idx))
      .filter((item): item is AttendanceRecord => item !== null)
    if (returned.length > 0) return returned

    const roster = await attendanceService.listBatchSessionRoster({
      batch_id: batchId,
      session: apiPayload.session,
      date,
    })
    return roster
      .filter((entry) => entry.status !== null)
      .map((entry) => ({
        id: entry.record_id || `att-${batchId}-${entry.user_id}-${date}`,
        orgId: localMeta?.orgId || '',
        batchId,
        batchName: localMeta?.batchName || 'Cohort Batch',
        studentId: entry.user_id,
        studentEmail: entry.employee_id || '',
        studentName: entry.display_name,
        date,
        sessionLabel: apiPayload.session,
        status: entry.status ?? 'present',
        markedBy: localMeta?.markedBy || 'Instructor',
        updatedAt: entry.marked_at || new Date().toISOString(),
      }))
  },

  /** PATCH /api/v1/attendance/records/{record_id} - Correct Record */
  async correctRecord(
    recordId: string,
    status: AttendanceStatus,
  ): Promise<AttendanceRecord | null> {
    if (isDevSession()) {
      return academyWorkspaceService.correctAttendanceRecord(recordId, status)
    }

    const { data } = await api.patch<unknown>(
      `/attendance/records/${encodeURIComponent(recordId)}`,
      { status },
    )
    return normalizeAttendanceRecord(unwrapApiData<unknown>(data))
  },

  /** GET /api/v1/attendance/export - Export Attendance */
  async exportAttendance(
    params: AttendanceExportParams,
  ): Promise<{ blob: Blob; filename: string }> {
    const filename = `attendance-${params.batch_id}-${params.to || new Date().toISOString().slice(0, 10)}.csv`
    if (isDevSession()) {
      let records = academyWorkspaceService.listAttendance({ batchId: params.batch_id })
      if (params.from) records = records.filter((r) => r.date >= params.from!)
      if (params.to) records = records.filter((r) => r.date <= params.to!)
      const escapeCsv = (value: string) => `"${value.replaceAll('"', '""')}"`
      const lines = [
        ['Date', 'Session', 'Student Name', 'Student Email', 'Status', 'Marked By', 'Note'].join(','),
        ...records.map((r) =>
          [
            r.date,
            r.sessionLabel,
            r.studentName,
            r.studentEmail,
            r.status,
            r.markedBy,
            r.note ?? '',
          ]
            .map(escapeCsv)
            .join(','),
        ),
      ]
      return {
        blob: new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' }),
        filename,
      }
    }

    const { data } = await api.get<Blob>('/attendance/export', {
      params: sanitizeParams(params),
      responseType: 'blob',
    })
    return {
      blob: data instanceof Blob ? data : new Blob([String(data)], { type: 'text/csv;charset=utf-8;' }),
      filename,
    }
  },

  /** GET /api/v1/attendance/summary - Class Summary */
  async getClassSummary(
    params: ClassSummaryParams,
    localMeta?: { batchName?: string },
  ): Promise<ClassAttendanceSummary> {
    if (isDevSession()) {
      const { dateFrom, dateTo } = defaultDateRange(params.from, params.to)
      const records = academyWorkspaceService
        .listAttendance({ batchId: params.batch_id })
        .filter((r) => r.date >= dateFrom && r.date <= dateTo)
      const batchName = localMeta?.batchName || records[0]?.batchName || 'Cohort Batch'
      const sessionKeys = new Set(records.map((r) => `${r.date}::${r.sessionLabel}`))
      const heldSessions = sessionKeys.size
      const byStudent = new Map<string, AttendanceRecord[]>()
      for (const r of records) {
        const key = r.studentId || r.studentEmail || r.studentName
        const list = byStudent.get(key) ?? []
        list.push(r)
        byStudent.set(key, list)
      }

      let items: StudentAttendanceRow[] = Array.from(byStudent.entries()).map(([key, rows]) => {
        const counts = computeD80Counts(rows, heldSessions, ATTENDANCE_THRESHOLD_PERCENT)
        return {
          ...counts,
          user_id: rows[0]?.studentId || key,
          display_name: rows[0]?.studentName || rows[0]?.studentEmail || 'Learner',
          employee_id: null,
        }
      })

      if (params.below_threshold !== undefined) {
        items = items.filter((item) => item.below_threshold === params.below_threshold)
      }
      if (params.sort === 'percentage') {
        items.sort((a, b) => (a.percentage ?? -1) - (b.percentage ?? -1))
      } else if (params.sort === '-percentage') {
        items.sort((a, b) => (b.percentage ?? -1) - (a.percentage ?? -1))
      } else {
        items.sort((a, b) => a.display_name.localeCompare(b.display_name))
      }

      const validPercentages = items
        .map((item) => item.percentage)
        .filter((p): p is number => typeof p === 'number')
      const class_average =
        validPercentages.length > 0
          ? Math.round(
              (validPercentages.reduce((sum, p) => sum + p, 0) / validPercentages.length) * 10,
            ) / 10
          : null

      return {
        batch: { id: params.batch_id, name: batchName },
        date_from: dateFrom,
        date_to: dateTo,
        threshold_percent: ATTENDANCE_THRESHOLD_PERCENT,
        class_average,
        total: items.length,
        items,
      }
    }

    const { data } = await api.get<unknown>('/attendance/summary', {
      params: sanitizeParams(params),
    })
    const obj = asRecord(unwrapApiData<unknown>(data)) ?? {}
    const batchObj = asRecord(obj.batch)
    const rawItems = Array.isArray(obj.items) ? obj.items : []
    const items: StudentAttendanceRow[] = rawItems
      .map((item) => {
        const r = asRecord(item)
        if (!r) return null
        return {
          ...normalizeCounts(r),
          user_id: asString(r.user_id),
          display_name: asString(r.display_name) || 'Learner',
          employee_id: typeof r.employee_id === 'string' ? r.employee_id : null,
        }
      })
      .filter((item): item is StudentAttendanceRow => item !== null)

    const { dateFrom, dateTo } = defaultDateRange(params.from, params.to)
    return {
      batch: {
        id: batchObj ? asString(batchObj.id, params.batch_id) : params.batch_id,
        name: batchObj ? asString(batchObj.name, 'Cohort Batch') : 'Cohort Batch',
      },
      date_from: asString(obj.date_from, dateFrom),
      date_to: asString(obj.date_to, dateTo),
      threshold_percent: asNumber(obj.threshold_percent, ATTENDANCE_THRESHOLD_PERCENT),
      class_average:
        typeof obj.class_average === 'number' && Number.isFinite(obj.class_average)
          ? obj.class_average
          : null,
      total: asNumber(obj.total, items.length),
      items,
    }
  },

  /** GET /api/v1/attendance/me - My Attendance */
  async listMyAttendance(
    params?: MyAttendanceListParams,
    localIdentity?: { studentId?: string | null; studentEmail?: string | null },
  ): Promise<MyAttendancePage> {
    if (isDevSession()) {
      let records = academyWorkspaceService.listAttendance({
        batchId: params?.batch_id,
        studentId: localIdentity?.studentId ?? undefined,
        studentEmail: localIdentity?.studentEmail ?? undefined,
      })
      if (params?.from) records = records.filter((r) => r.date >= params.from!)
      if (params?.to) records = records.filter((r) => r.date <= params.to!)
      const skip = Math.max(0, params?.skip ?? 0)
      const limit = Math.max(1, params?.limit ?? 50)
      return {
        total: records.length,
        items: records.slice(skip, skip + limit).map((r) => ({
          id: r.id,
          batch_id: r.batchId,
          user_id: r.studentId,
          session_date: r.date,
          session: r.sessionLabel,
          status: r.status,
          marked_at: r.updatedAt,
          batch_name: r.batchName,
        })),
      }
    }

    const { data } = await api.get<unknown>('/attendance/me', {
      params: sanitizeParams(params),
    })
    const obj = asRecord(unwrapApiData<unknown>(data))
    const paged = extractPagedItems<unknown>(data)
    const rawItems = obj && Array.isArray(obj.items) ? obj.items : paged.items
    const items = rawItems
      .map((item, idx) => normalizeMyAttendanceRecord(item, idx))
      .filter((item): item is MyAttendanceRecord => item !== null)
    return {
      total: obj && typeof obj.total === 'number' ? obj.total : paged.total || items.length,
      items,
    }
  },

  /** GET /api/v1/attendance/me/summary - My Summary */
  async getMySummary(
    params?: MyAttendanceSummaryParams,
    localIdentity?: { studentId?: string | null; studentEmail?: string | null },
  ): Promise<MyAttendanceSummary> {
    if (isDevSession()) {
      const { dateFrom, dateTo } = defaultDateRange(params?.from, params?.to)
      const records = academyWorkspaceService
        .listAttendance({
          studentId: localIdentity?.studentId ?? undefined,
          studentEmail: localIdentity?.studentEmail ?? undefined,
        })
        .filter((r) => r.date >= dateFrom && r.date <= dateTo)

      const byBatch = new Map<string, { name: string; rows: AttendanceRecord[] }>()
      for (const r of records) {
        const entry = byBatch.get(r.batchId) ?? { name: r.batchName, rows: [] }
        entry.rows.push(r)
        byBatch.set(r.batchId, entry)
      }

      const classes: MyClassAttendance[] = Array.from(byBatch.entries()).map(([batchId, info]) => ({
        batch: { id: batchId, name: info.name },
        ...computeD80Counts(info.rows, undefined, ATTENDANCE_THRESHOLD_PERCENT),
      }))
      const overall = computeD80Counts(records, undefined, ATTENDANCE_THRESHOLD_PERCENT)

      return {
        date_from: dateFrom,
        date_to: dateTo,
        threshold_percent: ATTENDANCE_THRESHOLD_PERCENT,
        classes,
        overall,
      }
    }

    const { data } = await api.get<unknown>('/attendance/me/summary', {
      params: sanitizeParams(params),
    })
    const obj = asRecord(unwrapApiData<unknown>(data)) ?? {}
    const { dateFrom, dateTo } = defaultDateRange(params?.from, params?.to)
    const rawClasses = Array.isArray(obj.classes) ? obj.classes : []
    const classes: MyClassAttendance[] = rawClasses.map((entry) => {
      const c = asRecord(entry) ?? {}
      const batchObj = asRecord(c.batch)
      return {
        batch: {
          id: batchObj ? asString(batchObj.id) : '',
          name: batchObj ? asString(batchObj.name, 'Cohort Batch') : 'Cohort Batch',
        },
        ...normalizeCounts(c),
      }
    })
    return {
      date_from: asString(obj.date_from, dateFrom),
      date_to: asString(obj.date_to, dateTo),
      threshold_percent: asNumber(obj.threshold_percent, ATTENDANCE_THRESHOLD_PERCENT),
      classes,
      overall: normalizeCounts(obj.overall),
    }
  },

  async getStudentAttendanceSummary(params: {
    studentId?: string | null
    studentEmail?: string | null
  }): Promise<AttendanceSummaryResult> {
    if (isDevSession()) return academyWorkspaceService.getStudentAttendanceSummary(params)
    const [summary, page] = await Promise.all([
      attendanceService.getMySummary().catch(() => null),
      attendanceService.listMyAttendance({ limit: 50 }).catch(() => ({ total: 0, items: [] })),
    ])
    const records: AttendanceRecord[] = page.items.map((item) => ({
      id: item.id,
      orgId: '',
      batchId: item.batch_id,
      batchName: item.batch_name,
      studentId: item.user_id,
      studentEmail: params.studentEmail || '',
      studentName: 'Learner',
      date: item.session_date,
      sessionLabel: item.session,
      status: item.status,
      markedBy: 'Instructor',
      updatedAt: item.marked_at,
    }))
    if (summary) {
      const overall = summary.overall
      return {
        totalSessions: overall.held || records.length,
        present: overall.present,
        late: overall.late,
        absent: overall.absent,
        excused: overall.excused,
        attendanceRate:
          typeof overall.percentage === 'number'
            ? Math.round(overall.percentage)
            : summarizeAttendance(records).attendanceRate,
        records,
      }
    }
    return summarizeAttendance(records)
  },
}
