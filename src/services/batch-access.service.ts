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

export interface FacultyTeachingProfile {
  profileId?: string
  profileTitle?: string
  assigned?: boolean
  orgId: string
  userId: string
  email: string
  displayName: string
  employeeId?: string | null
  designation: string
  departmentName?: string
  qualification?: string
  experience?: string
  subjects: string[]
  teachingSchedules?: Record<string, string>
  updatedAt: string
}

const STORAGE_KEY = 'heftin_batch_access_v1'
const FACULTY_PROFILES_KEY = 'heftin_faculty_profiles_v1'
const DEFAULT_ORG_ID = 'heftin-academy-test-org'
const DEFAULT_ORG_NAME = 'Heftin Academy Test Organization'

const DEFAULT_FACULTY_PROFILES: FacultyTeachingProfile[] = [
  {
    orgId: DEFAULT_ORG_ID,
    userId: 'dev-faculty',
    email: 'faculty@heftin.edu',
    displayName: 'Dr. Raghavendra Kulkarni',
    employeeId: 'EMP-FAC-02',
    designation: 'Faculty Evaluator',
    departmentName: 'General Studies & Polity',
    qualification: 'Ph.D. Public Policy · UPSC Prelims & Mains Mentor',
    experience: '9 years',
    subjects: ['General Studies', 'Indian Polity', 'Economy', 'Ethics & Essay'],
    teachingSchedules: {
      'batch-2026-a': 'Mon-Fri | 09:00 AM - 12:00 PM',
      'batch-csat-wknd': 'Sat-Sun | 10:00 AM - 01:00 PM',
      'batch-ethics-01': 'Tue & Thu | 04:00 PM - 06:00 PM',
    },
    updatedAt: '2026-12-20T09:00:00Z',
  },
  {
    orgId: DEFAULT_ORG_ID,
    userId: 'usr-103',
    email: 'meera.iyer@heftin.edu',
    displayName: 'Prof. Meera Iyer',
    employeeId: 'EMP-FAC-03',
    designation: 'Faculty Evaluator',
    departmentName: 'Sciences & Environment',
    qualification: 'M.Sc. Physics · Mains Answer Evaluation Lead',
    experience: '7 years',
    subjects: ['Mains Answer Writing', 'Ethics & Essay', 'Science & Tech', 'Environment'],
    teachingSchedules: {
      'batch-2026-a': 'Mon-Fri | 09:00 AM - 12:00 PM',
      'batch-2026-b': 'Mon-Fri | 02:00 PM - 05:00 PM',
      'batch-ethics-01': 'Tue & Thu | 04:00 PM - 06:00 PM',
    },
    updatedAt: '2026-12-20T09:00:00Z',
  },
]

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

function readProfiles(): FacultyTeachingProfile[] {
  if (typeof localStorage === 'undefined') return DEFAULT_FACULTY_PROFILES
  try {
    const raw = localStorage.getItem(FACULTY_PROFILES_KEY)
    if (!raw) return DEFAULT_FACULTY_PROFILES
    const parsed = JSON.parse(raw) as FacultyTeachingProfile[]
    return Array.isArray(parsed) ? parsed : DEFAULT_FACULTY_PROFILES
  } catch {
    return DEFAULT_FACULTY_PROFILES
  }
}

function writeProfiles(profiles: FacultyTeachingProfile[]): FacultyTeachingProfile[] {
  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(FACULTY_PROFILES_KEY, JSON.stringify(profiles))
    } catch {
      // Ignore storage quota errors
    }
  }
  return profiles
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
    return all.filter((entry) => entry.orgId === orgId)
  },

  syncWithLiveBatches(
    liveBatches: Batch[],
    departments: Department[],
    org?: { id: string; name: string } | null,
  ): BatchAccessEntry[] {
    const existing = readAll()
    const orgId = org?.id || DEFAULT_ORG_ID
    const orgName = org?.name || DEFAULT_ORG_NAME
    if (liveBatches.length === 0) return existing.filter((entry) => entry.orgId === orgId)

    const existingOrgEntries = existing.filter((entry) => entry.orgId === orgId)
    const otherOrgEntries = existing.filter((entry) => entry.orgId !== orgId)
    const existingById = new Map(existingOrgEntries.map((entry) => [entry.batchId, entry]))
    const deptById = new Map(departments.map((d) => [d.id, d.name]))

    const mergedOrg: BatchAccessEntry[] = liveBatches.map((batch) => {
      const prev = existingById.get(batch.id)
      const deptName =
        (batch.department_id ? deptById.get(batch.department_id) : undefined) ||
        prev?.departmentName ||
        'General'
      return {
        batchId: batch.id,
        batchName: batch.name,
        orgId,
        orgName,
        departmentId: batch.department_id,
        departmentName: deptName,
        schedule: prev?.schedule || 'Schedule assigned by coordinator',
        isActive: batch.is_active,
        faculty: prev?.faculty ?? [],
        students: prev?.students ?? [],
      }
    })

    writeAll([...otherOrgEntries, ...mergedOrg])
    return mergedOrg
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

  updateBatchSchedule(batchId: string, schedule: string, orgId?: string | null): BatchAccessEntry[] {
    const trimmed = schedule.trim()
    if (!trimmed) return readAll()
    const all = readAll()
    const next = all.map((entry) => {
      if (entry.batchId !== batchId) return entry
      if (orgId && entry.orgId !== orgId) return entry
      return { ...entry, schedule: trimmed }
    })
    return writeAll(next)
  },

  getFacultyProfiles(orgId: string): FacultyTeachingProfile[] {
    return readProfiles().filter((p) => p.orgId === orgId)
  },

  saveFacultyProfile(profile: FacultyTeachingProfile): FacultyTeachingProfile {
    const emailNorm = profile.email.trim().toLowerCase()
    const all = readProfiles()
    const idx = all.findIndex((item) => {
      if (item.orgId !== profile.orgId) return false
      if (profile.profileId && item.profileId === profile.profileId) return true
      if (profile.userId && item.userId === profile.userId) return true
      if (emailNorm && item.email.trim().toLowerCase() === emailNorm) return true
      return false
    })
    const existing = idx === -1 ? undefined : all[idx]
    const resolvedAssigned =
      profile.assigned !== undefined
        ? profile.assigned
        : Boolean(profile.userId.trim() || emailNorm)
    const nextRecord: FacultyTeachingProfile = {
      ...profile,
      profileId:
        profile.profileId ||
        existing?.profileId ||
        `fp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      assigned: resolvedAssigned,
      updatedAt: new Date().toISOString(),
    }
    if (idx === -1) {
      writeProfiles([nextRecord, ...all])
    } else {
      const updated = [...all]
      updated[idx] = { ...updated[idx], ...nextRecord }
      writeProfiles(updated)
    }
    return nextRecord
  },

  deleteFacultyProfile(orgId: string, profileIdOrUserId: string): FacultyTeachingProfile[] {
    const next = readProfiles().filter(
      (item) =>
        !(
          item.orgId === orgId &&
          (item.profileId === profileIdOrUserId || item.userId === profileIdOrUserId)
        ),
    )
    writeProfiles(next)
    return next.filter((item) => item.orgId === orgId)
  },

  assignProfileToFacultyUser(params: {
    orgId: string
    profileId: string
    user: {
      id: string
      email: string
      display_name: string
      employee_id?: string | null
      roleLabel?: string
    }
  }): FacultyTeachingProfile | null {
    const { orgId, profileId, user } = params
    const all = readProfiles()
    const source = all.find(
      (item) => item.orgId === orgId && (item.profileId === profileId || item.userId === profileId),
    )
    if (!source) return null

    const emailNorm = user.email.trim().toLowerCase()
    const previousUserProfile = all.find(
      (item) =>
        item.orgId === orgId &&
        item !== source &&
        (item.userId === user.id || (emailNorm && item.email.trim().toLowerCase() === emailNorm)),
    )

    const mergedSchedules: Record<string, string> = {
      ...(previousUserProfile?.teachingSchedules ?? {}),
      ...(source.teachingSchedules ?? {}),
    }
    const mergedSubjects = Array.from(
      new Set([...(previousUserProfile?.subjects ?? []), ...(source.subjects ?? [])]),
    )

    const updatedProfile: FacultyTeachingProfile = {
      ...source,
      profileId: source.profileId || profileId,
      userId: user.id,
      email: user.email,
      displayName: user.display_name,
      employeeId: user.employee_id ?? source.employeeId ?? previousUserProfile?.employeeId ?? null,
      designation: source.designation || user.roleLabel || previousUserProfile?.designation || 'Faculty',
      subjects: mergedSubjects,
      teachingSchedules: mergedSchedules,
      assigned: true,
      updatedAt: new Date().toISOString(),
    }

    const filtered = all.filter((item) => item !== source && item !== previousUserProfile)
    writeProfiles([updatedProfile, ...filtered])

    const assignments = Object.entries(mergedSchedules).map(([batchId, schedule]) => ({
      batchId,
      schedule,
    }))
    if (assignments.length > 0) {
      batchAccessService.setFacultyTeachingAssignments({
        orgId,
        faculty: {
          id: user.id,
          email: user.email,
          fullName: user.display_name,
          roleLabel: updatedProfile.designation,
          subjects: mergedSubjects,
        },
        assignments,
      })
    }

    return updatedProfile
  },

  setFacultyTeachingAssignments(params: {
    orgId: string
    faculty: BatchMemberRef
    assignments: Array<{ batchId: string; schedule?: string }>
  }): BatchAccessEntry[] {
    const { orgId, faculty, assignments } = params
    const selectedIds = new Set(assignments.map((a) => a.batchId))
    const scheduleByBatchId = new Map(
      assignments
        .filter((a) => typeof a.schedule === 'string' && a.schedule.trim().length > 0)
        .map((a) => [a.batchId, a.schedule!.trim()]),
    )

    const all = readAll()
    const next = all.map((entry) => {
      if (entry.orgId !== orgId) return entry
      const filteredFaculty = entry.faculty.filter(
        (member) => !matchesMember(member, faculty.id, faculty.email),
      )
      if (!selectedIds.has(entry.batchId)) {
        return { ...entry, faculty: filteredFaculty }
      }
      const nextSchedule = scheduleByBatchId.get(entry.batchId) ?? entry.schedule
      return {
        ...entry,
        schedule: nextSchedule,
        faculty: [...filteredFaculty, faculty],
      }
    })
    writeAll(next)

    const profiles = readProfiles()
    const emailNorm = faculty.email.trim().toLowerCase()
    const pIdx = profiles.findIndex(
      (p) =>
        p.orgId === orgId &&
        (p.userId === faculty.id || (emailNorm && p.email.trim().toLowerCase() === emailNorm)),
    )
    if (pIdx !== -1) {
      const nextSchedules: Record<string, string> = {}
      for (const item of assignments) {
        const matchedBatch = next.find((b) => b.orgId === orgId && b.batchId === item.batchId)
        const resolved = item.schedule?.trim() || matchedBatch?.schedule
        if (resolved) nextSchedules[item.batchId] = resolved
      }
      const updatedProfiles = [...profiles]
      updatedProfiles[pIdx] = {
        ...updatedProfiles[pIdx],
        teachingSchedules: nextSchedules,
        updatedAt: new Date().toISOString(),
      }
      writeProfiles(updatedProfiles)
    }

    return next.filter((entry) => entry.orgId === orgId)
  },
}
