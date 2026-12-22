import type { AttendanceRecord, AttendanceStatus } from '@/services/academy-workspace.service'

export interface AttendanceListParams {
  batch_id?: string
  session?: string
  student_id?: string
  date?: string
  start_date?: string
  end_date?: string
  status?: AttendanceStatus | string
  organization_id?: string
  page?: number
  page_size?: number
}

export interface AttendanceBatchSessionParams {
  batch_id: string
  session: string
  date: string
}

export interface AttendanceStudentOut {
  user_id: string
  display_name: string
  employee_id: string | null
  status: AttendanceStatus | null
  marked_at: string | null
  record_id: string | null
}

export interface MarkAttendanceEntryIn {
  student_id: string
  student_email?: string
  student_name?: string
  status: AttendanceStatus
  note?: string | null
}

export interface MarkAttendanceIn {
  session?: string
  session_label?: string
  entries: MarkAttendanceEntryIn[]
}

export interface AttendanceMarkItemIn {
  user_id: string
  status: AttendanceStatus
}

export interface AttendanceMarkApiPayload {
  session: string
  records: AttendanceMarkItemIn[]
}

export interface AttendanceCorrectionIn {
  status: AttendanceStatus
}

export interface BatchRef {
  id: string
  name: string
}

export interface AttendanceCounts {
  held: number
  present: number
  late: number
  absent: number
  excused: number
  unmarked: number
  percentage: number | null
  below_threshold: boolean
}

export interface StudentAttendanceRow extends AttendanceCounts {
  user_id: string
  display_name: string
  employee_id: string | null
}

export interface ClassAttendanceSummary {
  batch: BatchRef
  date_from: string
  date_to: string
  threshold_percent: number
  class_average: number | null
  total: number
  items: StudentAttendanceRow[]
}

export interface ClassSummaryParams {
  batch_id: string
  from?: string
  to?: string
  sort?: 'name' | 'percentage' | '-percentage'
  below_threshold?: boolean
}

export interface AttendanceExportParams {
  batch_id: string
  from?: string
  to?: string
}

export interface MyAttendanceListParams {
  from?: string
  to?: string
  batch_id?: string
  skip?: number
  limit?: number
}

export interface MyAttendanceRecord {
  id: string
  batch_id: string
  user_id: string
  session_date: string
  session: string
  status: AttendanceStatus
  marked_at: string
  batch_name: string
}

export interface MyAttendancePage {
  total: number
  items: MyAttendanceRecord[]
}

export interface MyClassAttendance extends AttendanceCounts {
  batch: BatchRef
}

export interface MyAttendanceSummary {
  date_from: string
  date_to: string
  threshold_percent: number
  classes: MyClassAttendance[]
  overall: AttendanceCounts
}

export interface MyAttendanceSummaryParams {
  from?: string
  to?: string
}

export interface AttendanceSummaryResult {
  totalSessions: number
  present: number
  late: number
  absent: number
  excused?: number
  attendanceRate: number
  records: AttendanceRecord[]
}
