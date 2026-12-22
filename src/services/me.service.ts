import api from '@/lib/axios'
import { extractPagedItems, unwrapApiData } from '@/lib/api-response'
import { getAccessToken } from '@/lib/storage'
import { academyWorkspaceService } from '@/services/academy-workspace.service'
import { computeD80Counts } from '@/services/attendance.service'
import { batchAccessService } from '@/services/batch-access.service'
import { developmentAuthService } from '@/services/development-auth.service'

export interface MyClass {
  id: string
  name: string
  department: string | null
  subjects: string[] | null
  teachers: string[] | null
  student_count: number | null
  attendance_percent_30d: number | null
}

export interface MyClassList {
  total: number
  items: MyClass[]
}

function isDevSession(): boolean {
  return (
    typeof window !== 'undefined' &&
    developmentAuthService.shouldUseLocalStore(getAccessToken())
  )
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null
}

function asStringArray(value: unknown): string[] | null {
  if (!Array.isArray(value)) return null
  return value.filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
}

export function normalizeMyClass(raw: unknown): MyClass | null {
  const r = asRecord(raw)
  if (!r) return null
  const id = typeof r.id === 'string' ? r.id.trim() : ''
  const name = typeof r.name === 'string' ? r.name.trim() : ''
  if (!id || !name) return null

  return {
    id,
    name,
    department: typeof r.department === 'string' && r.department.trim() ? r.department.trim() : null,
    subjects: asStringArray(r.subjects),
    teachers: asStringArray(r.teachers),
    student_count:
      typeof r.student_count === 'number' && Number.isFinite(r.student_count)
        ? r.student_count
        : null,
    attendance_percent_30d:
      typeof r.attendance_percent_30d === 'number' && Number.isFinite(r.attendance_percent_30d)
        ? r.attendance_percent_30d
        : null,
  }
}

export const meService = {
  /** GET /api/v1/me/classes - My Classes */
  async getMyClasses(localContext?: {
    userId?: string | null
    email?: string | null
    orgId?: string | null
    orgName?: string | null
    isStudent?: boolean
    isOrgAdmin?: boolean
  }): Promise<MyClassList> {
    if (isDevSession()) {
      const orgId = localContext?.orgId || 'heftin-academy-test-org'
      const allBatches = batchAccessService.listAll(orgId)
      const emailLower = localContext?.email?.trim().toLowerCase()

      const visible = localContext?.isOrgAdmin
        ? allBatches
        : localContext?.isStudent
          ? allBatches.filter((batch) =>
              batch.students.some(
                (s) =>
                  (localContext.userId && s.id === localContext.userId) ||
                  (emailLower && s.email.toLowerCase() === emailLower),
              ),
            )
          : allBatches.filter((batch) =>
              batch.faculty.some(
                (f) =>
                  (localContext?.userId && f.id === localContext.userId) ||
                  (emailLower && f.email.toLowerCase() === emailLower),
              ),
            )

      const fallbackVisible = visible.length > 0 ? visible : allBatches
      const items: MyClass[] = fallbackVisible.map((batch) => {
        const subjectSet = new Set<string>()
        batch.faculty.forEach((f) => f.subjects?.forEach((s) => subjectSet.add(s)))
        const records = academyWorkspaceService.listAttendance({ batchId: batch.batchId })
        const counts = computeD80Counts(records)
        return {
          id: batch.batchId,
          name: batch.batchName,
          department: batch.departmentName || null,
          subjects: localContext?.isStudent ? Array.from(subjectSet) : null,
          teachers: localContext?.isStudent ? batch.faculty.map((f) => f.fullName) : null,
          student_count: localContext?.isStudent ? null : batch.students.length,
          attendance_percent_30d: localContext?.isStudent ? null : counts.percentage,
        }
      })

      return { total: items.length, items }
    }

    const { data } = await api.get<unknown>('/me/classes')
    const unwrapped = unwrapApiData<unknown>(data)
    const obj = asRecord(unwrapped)
    const rawItems =
      obj && Array.isArray(obj.items)
        ? obj.items
        : Array.isArray(unwrapped)
          ? unwrapped
          : extractPagedItems<unknown>(data).items
    const items = rawItems
      .map(normalizeMyClass)
      .filter((item): item is MyClass => item !== null)
    return {
      total: obj && typeof obj.total === 'number' ? obj.total : items.length,
      items,
    }
  },
}
