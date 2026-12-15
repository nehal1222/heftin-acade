import type { AuthScope } from '@/types/auth'
import type { Batch } from '@/services/batch.service'
import type { Department } from '@/services/department.service'

export interface BatchMemberRef {
  id: string
  email: string
  fullName: string
  roleLabel: string
  subjects?: string[]
}

export interface BatchAccessEntry {
  batchId: string
  batchName: string
  orgId: string
  orgName: string
  departmentId: string | null
  departmentName: string
  schedule: string
  isActive: boolean
  faculty: BatchMemberRef[]
  students: BatchMemberRef[]
}

const STORAGE_KEY = 'heftin_batch_access_v1'
const DEFAULT_ORG_ID = 'heftin-academy-test-org'
const DEFAULT_ORG_NAME = 'Heftin Academy Test Organization'

const DEFAULT_BATCH_ACCESS: BatchAccessEntry[] = [
  {
    batchId: 'batch-2026-a',
    batchName: 'Prelims & Mains 2026 - Batch A',
    orgId: DEFAULT_ORG_ID,
    orgName: DEFAULT_ORG_NAME,
    departmentId: 'dept-gs',
    departmentName: 'General Studies & Polity',
    schedule: 'Mon-Fri | 09:00 AM - 12:00 PM',
    isActive: true,
    faculty: [
      {
        id: 'dev-faculty',
        email: 'faculty@heftin.edu',
        fullName: 'Dr. Raghavendra Kulkarni',
        roleLabel: 'Faculty Evaluator',
        subjects: ['General Studies', 'Indian Polity', 'Economy'],
      },
      {
        id: 'usr-103',
        email: 'meera.iyer@heftin.edu',
        fullName: 'Prof. Meera Iyer',
        roleLabel: 'Faculty Evaluator',
        subjects: ['Mains Answer Writing', 'Ethics & Essay'],
      },
    ],
    students: [
      {
        id: 'dev-student',
        email: 'student@heftin.edu',
        fullName: 'Arjun Kumar',
        roleLabel: 'Student',
        subjects: ['General Studies', 'Indian Polity', 'Economy'],
      },
      {
        id: 'usr-106',
        email: 'priya.sharma@heftin.edu',
        fullName: 'Priya Sharma',
        roleLabel: 'Student',
        subjects: ['General Studies', 'History'],
      },
    ],
  },
  {
    batchId: 'batch-2026-b',
    batchName: 'Foundation 2026 - Batch B',
    orgId: DEFAULT_ORG_ID,
    orgName: DEFAULT_ORG_NAME,
    departmentId: 'dept-sci',
    departmentName: 'Sciences & Environment',
    schedule: 'Mon-Fri | 02:00 PM - 05:00 PM',
    isActive: true,
    faculty: [
      {
        id: 'usr-103',
        email: 'meera.iyer@heftin.edu',
        fullName: 'Prof. Meera Iyer',
        roleLabel: 'Faculty Evaluator',
        subjects: ['Science & Tech', 'Environment'],
      },
    ],
    students: [
      {
        id: 'usr-106',
        email: 'priya.sharma@heftin.edu',
        fullName: 'Priya Sharma',
        roleLabel: 'Student',
        subjects: ['Sciences & Environment'],
      },
    ],
  },
  {
    batchId: 'batch-csat-wknd',
    batchName: 'Weekend CSAT Sprint 2026',
    orgId: DEFAULT_ORG_ID,
    orgName: DEFAULT_ORG_NAME,
    departmentId: 'dept-quant',
    departmentName: 'CSAT & Quantitative Reasoning',
    schedule: 'Sat-Sun | 10:00 AM - 01:00 PM',
    isActive: true,
    faculty: [
      {
        id: 'dev-faculty',
        email: 'faculty@heftin.edu',
        fullName: 'Dr. Raghavendra Kulkarni',
        roleLabel: 'Faculty Evaluator',
        subjects: ['CSAT', 'Quantitative Aptitude'],
      },
    ],
    students: [
      {
        id: 'dev-student',
        email: 'student@heftin.edu',
        fullName: 'Arjun Kumar',
        roleLabel: 'Student',
        subjects: ['CSAT'],
      },
    ],
  },
  {
    batchId: 'batch-ethics-01',
    batchName: 'Mains Ethics & Essay Cohort',
    orgId: DEFAULT_ORG_ID,
    orgName: DEFAULT_ORG_NAME,
    departmentId: 'dept-ethics',
    departmentName: 'Ethics, Essay & Mains Mentorship',
    schedule: 'Tue & Thu | 04:00 PM - 06:00 PM',
    isActive: true,
    faculty: [
      {
        id: 'dev-faculty',
        email: 'faculty@heftin.edu',
        fullName: 'Dr. Raghavendra Kulkarni',
        roleLabel: 'Faculty Evaluator',
        subjects: ['Ethics & Essay'],
      },
      {
        id: 'usr-103',
        email: 'meera.iyer@heftin.edu',
        fullName: 'Prof. Meera Iyer',
        roleLabel: 'Faculty Evaluator',
        subjects: ['Case Studies', 'Essay Mentorship'],
      },
    ],
    students: [],
  },
]

function readAll(): BatchAccessEntry[] {
  if (typeof localStorage === 'undefined') return DEFAULT_BATCH_ACCESS
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return DEFAULT_BATCH_ACCESS
    const parsed = JSON.parse(raw) as BatchAccessEntry[]
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_BATCH_ACCESS
  } catch {
    return DEFAULT_BATCH_ACCESS
  }
}

function writeAll(entries: BatchAccessEntry[]): BatchAccessEntry[] {
  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(entries))
    } catch {
      // Ignore storage quota errors
    }
  }
  return entries
}

function matchesMember(
  member: BatchMemberRef,
  userId?: string | null,
  email?: string | null,
): boolean {
  const emailNorm = email?.trim().toLowerCase()
  if (userId && member.id === userId) return true
  if (emailNorm && member.email.trim().toLowerCase() === emailNorm) return true
  return false
}

export const batchAccessService = {
  listAll(orgId?: string | null): BatchAccessEntry[] {
    const all = readAll()
    if (!orgId) return all
    const scoped = all.filter((entry) => entry.orgId === orgId)
    return scoped.length > 0 ? scoped : all
  },

  syncWithLiveBatches(
    liveBatches: Batch[],
    departments: Department[],
    org?: { id: string; name: string } | null,
  ): BatchAccessEntry[] {
    if (liveBatches.length === 0) return readAll()
    const existing = readAll()
    const existingById = new Map(existing.map((entry) => [entry.batchId, entry]))
    const deptById = new Map(departments.map((d) => [d.id, d.name]))
    const orgId = org?.id || DEFAULT_ORG_ID
    const orgName = org?.name || DEFAULT_ORG_NAME

    const merged: BatchAccessEntry[] = liveBatches.map((batch) => {
      const prev = existingById.get(batch.id)
      const deptName =
        (batch.department_id ? deptById.get(batch.department_id) : undefined) ||
        prev?.departmentName ||
        'General'
      return {
        batchId: batch.id,
        batchName: batch.name,
        orgId: prev?.orgId || orgId,
        orgName: prev?.orgName || orgName,
        departmentId: batch.department_id,
        departmentName: deptName,
        schedule: prev?.schedule || 'Schedule assigned by coordinator',
        isActive: batch.is_active,
        faculty: prev?.faculty ?? [],
        students: prev?.students ?? [],
      }
    })

    return writeAll(merged)
  },

  getForStudent(params: {
    userId?: string | null
    email?: string | null
    scopes?: AuthScope[]
    orgId?: string | null
    orgName?: string | null
  }): BatchAccessEntry[] {
    const all = batchAccessService.listAll(params.orgId)
    const knownBatchIds = new Set(all.map((entry) => entry.batchId))
    const matched = all.filter((entry) =>
      entry.students.some((student) => matchesMember(student, params.userId, params.email)),
    )

    const extraFromScopes: BatchAccessEntry[] = (params.scopes ?? [])
      .filter((scope) => scope.type === 'batch' && !knownBatchIds.has(scope.id))
      .map((scope) => ({
        batchId: scope.id,
        batchName: scope.name || scope.id,
        orgId: params.orgId || DEFAULT_ORG_ID,
        orgName: params.orgName || DEFAULT_ORG_NAME,
        departmentId: null,
        departmentName: 'Assigned Cohort',
        schedule: 'Active enrollment',
        isActive: true,
        faculty: [],
        students: [],
      }))

    return [...matched, ...extraFromScopes]
  },

  getForFaculty(params: {
    userId?: string | null
    email?: string | null
    scopes?: AuthScope[]
    orgId?: string | null
    orgName?: string | null
  }): BatchAccessEntry[] {
    const all = batchAccessService.listAll(params.orgId)
    const scopeBatchIds = new Set(
      (params.scopes ?? [])
        .filter((scope) => scope.type === 'batch')
        .map((scope) => scope.id),
    )
    const scopeDeptIds = new Set(
      (params.scopes ?? [])
        .filter((scope) => scope.type === 'department')
        .map((scope) => scope.id),
    )

    const matched = all.filter(
      (entry) =>
        scopeBatchIds.has(entry.batchId) ||
        (entry.departmentId !== null && scopeDeptIds.has(entry.departmentId)) ||
        entry.faculty.some((member) => matchesMember(member, params.userId, params.email)),
    )

    const matchedIds = new Set(matched.map((entry) => entry.batchId))
    const extraFromScopes: BatchAccessEntry[] = (params.scopes ?? [])
      .filter((scope) => scope.type === 'batch' && !matchedIds.has(scope.id))
      .map((scope) => ({
        batchId: scope.id,
        batchName: scope.name || scope.id,
        orgId: params.orgId || DEFAULT_ORG_ID,
        orgName: params.orgName || DEFAULT_ORG_NAME,
        departmentId: null,
        departmentName: 'Assigned Cohort',
        schedule: 'Assigned batch',
        isActive: true,
        faculty: [],
        students: [],
      }))

    return [...matched, ...extraFromScopes]
  },

  getForOrgAdmin(orgId?: string | null): BatchAccessEntry[] {
    return batchAccessService.listAll(orgId)
  },

  assignStudentToBatch(batchId: string, student: BatchMemberRef): BatchAccessEntry[] {
    const all = readAll()
    const next = all.map((entry) => {
      if (entry.batchId !== batchId) return entry
      const exists = entry.students.some((s) => matchesMember(s, student.id, student.email))
      if (exists) return entry
      return { ...entry, students: [...entry.students, student] }
    })
    return writeAll(next)
  },

  removeStudentFromBatch(batchId: string, studentIdOrEmail: string): BatchAccessEntry[] {
    const target = studentIdOrEmail.trim().toLowerCase()
    const all = readAll()
    const next = all.map((entry) => {
      if (entry.batchId !== batchId) return entry
      return {
        ...entry,
        students: entry.students.filter(
          (s) => s.id.toLowerCase() !== target && s.email.trim().toLowerCase() !== target,
        ),
      }
    })
    return writeAll(next)
  },

  assignFacultyToBatch(batchId: string, faculty: BatchMemberRef): BatchAccessEntry[] {
    const all = readAll()
    const next = all.map((entry) => {
      if (entry.batchId !== batchId) return entry
      const exists = entry.faculty.some((f) => matchesMember(f, faculty.id, faculty.email))
      if (exists) return entry
      return { ...entry, faculty: [...entry.faculty, faculty] }
    })
    return writeAll(next)
  },

  removeFacultyFromBatch(batchId: string, facultyIdOrEmail: string): BatchAccessEntry[] {
    const target = facultyIdOrEmail.trim().toLowerCase()
    const all = readAll()
    const next = all.map((entry) => {
      if (entry.batchId !== batchId) return entry
      return {
        ...entry,
        faculty: entry.faculty.filter(
          (f) => f.id.toLowerCase() !== target && f.email.trim().toLowerCase() !== target,
        ),
      }
    })
    return writeAll(next)
  },
}
