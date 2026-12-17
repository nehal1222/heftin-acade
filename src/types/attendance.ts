import type { AttendanceRecord, AttendanceStatus } from '@/services/academy-workspace.service'

export interface AttendanceListParams {
  batch_id?: string
  student_id?: string
  date?: string
  start_date?: string
  end_date?: string
  status?: AttendanceStatus | string
  organization_id?: string
  page?: number
  page_size?: number
}

export interface MarkAttendanceEntryIn {
  student_id: string
  student_email?: string
  student_name?: string
  status: AttendanceStatus
  note?: string | null
}

export interface MarkAttendanceIn {
  session_label?: string
  entries: MarkAttendanceEntryIn[]
}

export interface AttendanceSummaryResult {
  totalSessions: number
  present: number
  late: number
  absent: number
  attendanceRate: number
  records: AttendanceRecord[]
}