import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Building2,
  GraduationCap,
  Layers,
  Plus,
  UserCheck,
  Users,
  X,
} from 'lucide-react'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Select } from '@/components/ui/Select'
import {
  SectionHeader,
  StatusPill,
} from '@/components/dashboard/DashboardPrimitives'
import { useAuth } from '@/contexts/useAuth'
import { ACADEMY_ROUTES } from '@/lib/academy-routes'
import { ROUTES } from '@/lib/constants'
import { academyWorkspaceService } from '@/services/academy-workspace.service'
import { getAttendanceRateTone } from '@/services/attendance.service'
import {
  batchAccessService,
  type BatchAccessEntry,
  type BatchMemberRef,
} from '@/services/batch-access.service'
import { batchService } from '@/services/batch.service'
import { departmentService } from '@/services/department.service'
import { userService } from '@/services/user.service'
import type { UserSummary } from '@/types/user'

export type BatchAccessMode = 'student' | 'faculty' | 'org_admin'

interface BatchAccessSectionProps {
  mode: BatchAccessMode
  surface?: 'dashboard' | 'profile'
  defaultAddOpen?: boolean
  onAccessChange?: () => void
}

export function BatchAccessSection({
  mode,
  surface = 'profile',
  defaultAddOpen = false,
  onAccessChange,
}: BatchAccessSectionProps) {
  const { user, scopes } = useAuth()
  const orgId = user?.organization?.id ?? null
  const orgName =
    user?.organization?.display_name ||
    user?.organization?.name ||
    'Organization'

  const [tick, setTick] = useState(0)
  const [orgUsers, setOrgUsers] = useState<UserSummary[]>([])
  const [addPanelOpen, setAddPanelOpen] = useState(defaultAddOpen || mode === 'org_admin')
  const [selectedBatchId, setSelectedBatchId] = useState('')
  const [selectedStudentId, setSelectedStudentId] = useState('')
  const [selectedFacultyId, setSelectedFacultyId] = useState('')
  const [studentJoinBatchId, setStudentJoinBatchId] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    if (defaultAddOpen) setAddPanelOpen(true)
  }, [defaultAddOpen])

  useEffect(() => {
    if (mode === 'student') return
    let active = true
    Promise.all([
      batchService.getBatches().catch(() => []),
      departmentService.getDepartments().catch(() => []),
    ]).then(([liveBatches, liveDepts]) => {
      if (!active || liveBatches.length === 0) return
      batchAccessService.syncWithLiveBatches(
        liveBatches,
        liveDepts,
        orgId ? { id: orgId, name: orgName } : null,
      )
      setTick((t) => t + 1)
    })
    return () => {
      active = false
    }
  }, [mode, orgId, orgName])

  useEffect(() => {
    if (mode === 'student') return
    let active = true
    userService
      .listUsers()
      .then((users) => {
        if (active) setOrgUsers(users.filter((u) => u.status === 'active'))
      })
      .catch(() => {
        if (active) setOrgUsers([])
      })
    return () => {
      active = false
    }
  }, [mode])

  const allOrgBatches: BatchAccessEntry[] = useMemo(() => {
    void tick
    return batchAccessService.listAll(orgId)
  }, [orgId, tick])

  const batches: BatchAccessEntry[] = useMemo(() => {
    void tick
    if (mode === 'student') {
      return batchAccessService.getForStudent({
        userId: user?.id,
        email: user?.email,
        scopes,
        orgId,
        orgName,
      })
    }
    if (mode === 'faculty') {
      return batchAccessService.getForFaculty({
        userId: user?.id,
        email: user?.email,
        scopes,
        orgId,
        orgName,
      })
    }
    return batchAccessService.getForOrgAdmin(orgId)
  }, [mode, user?.id, user?.email, scopes, orgId, orgName, tick])

  const availableBatchesForStudent = useMemo(() => {
    if (mode !== 'student') return []
    const enrolledIds = new Set(batches.map((b) => b.batchId))
    return allOrgBatches.filter((b) => b.isActive && !enrolledIds.has(b.batchId))
  }, [mode, allOrgBatches, batches])

  useEffect(() => {
    if (!selectedBatchId && batches.length > 0) {
      setSelectedBatchId(batches[0].batchId)
    }
  }, [batches, selectedBatchId])

  useEffect(() => {
    if (availableBatchesForStudent.length > 0) {
      if (!availableBatchesForStudent.some((b) => b.batchId === studentJoinBatchId)) {
        setStudentJoinBatchId(availableBatchesForStudent[0].batchId)
      }
    } else {
      setStudentJoinBatchId('')
    }
  }, [availableBatchesForStudent, studentJoinBatchId])

  const studentCandidates = useMemo(() => {
    const byEmail = new Map<string, BatchMemberRef>()
    for (const u of orgUsers) {
      if (!u.role || u.role.name === 'student' || u.role.name === 'individual') {
        byEmail.set(u.email.trim().toLowerCase(), {
          id: u.id,
          email: u.email,
          fullName: u.display_name,
          roleLabel: u.role?.display_name || 'Student',
        })
      }
    }
    for (const batch of allOrgBatches) {
      for (const s of batch.students) {
        const key = s.email.trim().toLowerCase()
        if (!byEmail.has(key)) {
          byEmail.set(key, s)
        }
      }
    }
    return Array.from(byEmail.values())
  }, [orgUsers, allOrgBatches])

  const facultyCandidates = useMemo(
    () =>
      orgUsers
        .filter(
          (u) =>
            u.role &&
            u.role.name !== 'student' &&
            u.role.name !== 'individual' &&
            u.role.name !== 'org_admin',
        )
        .map<BatchMemberRef>((u) => ({
          id: u.id,
          email: u.email,
          fullName: u.display_name,
          roleLabel: u.role?.display_name || 'Faculty',
        })),
    [orgUsers],
  )

  function recordAudit(action: string, target: string) {
    academyWorkspaceService.logActivity({
      actor: user?.full_name || 'User',
      actorId: user?.id,
      actorEmail: user?.email,
      orgId: orgId ?? undefined,
      role:
        user?.role?.display_name ||
        (mode === 'org_admin' ? 'Organization Admin' : mode === 'faculty' ? 'Faculty' : 'Student'),
      action,
      target,
      category: 'access',
    })
    setTick((t) => t + 1)
    onAccessChange?.()
  }

  function handleStudentAddBatch() {
    if (!studentJoinBatchId || !user) return
    const targetBatch = allOrgBatches.find((b) => b.batchId === studentJoinBatchId)
    if (!targetBatch) return
    const member: BatchMemberRef = {
      id: user.id,
      email: user.email,
      fullName: user.full_name || user.email,
      roleLabel: user.role?.display_name || 'Student',
      subjects: user.profile?.preferred_subjects,
    }
    batchAccessService.assignStudentToBatch(targetBatch.batchId, member)
    setNotice(`Added batch access for ${targetBatch.batchName}.`)
    recordAudit('Added batch access', targetBatch.batchName)
  }

  function handleStudentRemoveBatch(batch: BatchAccessEntry) {
    if (!user) return
    batchAccessService.removeStudentFromBatch(batch.batchId, user.email || user.id)
    setNotice(`Removed ${batch.batchName} from your batch access.`)
    recordAudit('Removed batch access', batch.batchName)
  }

  function handleAssignStudent() {
    if (!selectedBatchId || !selectedStudentId) return
    const candidate = studentCandidates.find((u) => u.id === selectedStudentId)
    const batch = batches.find((b) => b.batchId === selectedBatchId)
    if (!candidate || !batch) return
    batchAccessService.assignStudentToBatch(batch.batchId, candidate)
    setSelectedStudentId('')
    setNotice(`Added ${candidate.fullName} to ${batch.batchName}.`)
    recordAudit('Assigned student to batch', `${candidate.fullName} -> ${batch.batchName}`)
  }

  function handleRemoveStudent(batch: BatchAccessEntry, student: BatchMemberRef) {
    batchAccessService.removeStudentFromBatch(batch.batchId, student.email || student.id)
    setNotice(`Removed ${student.fullName} from ${batch.batchName}.`)
    recordAudit('Removed student from batch', `${student.fullName} <- ${batch.batchName}`)
  }

  function handleAssignFaculty() {
    if (!selectedBatchId || !selectedFacultyId) return
    const candidate = facultyCandidates.find((u) => u.id === selectedFacultyId)
    const batch = batches.find((b) => b.batchId === selectedBatchId)
    if (!candidate || !batch) return
    batchAccessService.assignFacultyToBatch(batch.batchId, candidate)
    setSelectedFacultyId('')
    setNotice(`Assigned ${candidate.fullName} to ${batch.batchName}.`)
    recordAudit('Assigned faculty to batch', `${candidate.fullName} -> ${batch.batchName}`)
  }

  function handleRemoveFaculty(batch: BatchAccessEntry, faculty: BatchMemberRef) {
    batchAccessService.removeFacultyFromBatch(batch.batchId, faculty.email || faculty.id)
    setNotice(`Removed ${faculty.fullName} from ${batch.batchName}.`)
    recordAudit('Removed faculty from batch', `${faculty.fullName} <- ${batch.batchName}`)
  }

  const uniqueFacultyCount = useMemo(() => {
    const emails = new Set<string>()
    for (const batch of batches) {
      for (const f of batch.faculty) emails.add(f.email.toLowerCase())
    }
    return emails.size
  }, [batches])

  const uniqueStudentCount = useMemo(() => {
    const emails = new Set<string>()
    for (const batch of batches) {
      for (const s of batch.students) emails.add(s.email.toLowerCase())
    }
    return emails.size
  }, [batches])

  const sectionTitle =
    mode === 'student'
      ? 'My batch access & faculty'
      : mode === 'faculty'
        ? 'Assigned batches & students'
        : 'Organization batch access'

  const sectionDescription =
    mode === 'student'
      ? 'Active cohorts you belong to under your organization along with your assigned faculty mentors.'
      : mode === 'faculty'
        ? 'Cohorts assigned to you within your organization and the students enrolled in each batch.'
        : 'Manage which students and faculty have access to each batch across your organization.'

  const addButtonLabel =
    mode === 'student'
      ? 'Add Batch'
      : mode === 'faculty'
        ? 'Add Student'
        : 'Add Access'

  if ((mode as string) === 'student') return null
  return (
    <Card className="space-y-5 p-6 sm:p-7">
      <SectionHeader
        title={sectionTitle}
        description={sectionDescription}
        action={
          <div className="flex flex-wrap items-center gap-2.5">
            <Button
              type="button"
              size="sm"
              variant={addPanelOpen ? 'outline' : 'primary'}
              onClick={() => setAddPanelOpen((open) => !open)}
            >
              <Plus size={14} className="mr-1.5" />
              {addPanelOpen ? 'Close' : addButtonLabel}
            </Button>
            {mode === 'student' ? (
              surface === 'dashboard' ? (
                <Link
                  to={ACADEMY_ROUTES.SETTINGS}
                  className="text-xs font-semibold text-primary hover:underline"
                >
                  Open My Profile
                </Link>
              ) : (
                <Link
                  to={ROUTES.DASHBOARD}
                  className="text-xs font-semibold text-primary hover:underline"
                >
                  Open Student Dashboard
                </Link>
              )
            ) : (
              <Link
                to={ROUTES.BATCHES}
                className="text-xs font-semibold text-primary hover:underline"
              >
                Manage all batches
              </Link>
            )}
          </div>
        }
      />

      <div className="flex flex-wrap items-center gap-3 rounded-lg border border-border bg-surface px-4 py-3 text-xs">
        <div className="flex items-center gap-2 font-semibold text-foreground-strong">
          <Building2 size={14} className="text-primary" aria-hidden="true" />
          <span>{orgName}</span>
        </div>
        <span className="text-border">|</span>
        <div className="flex items-center gap-1.5 text-muted">
          <Layers size={13} className="text-primary" aria-hidden="true" />
          <span>
            {batches.length} {batches.length === 1 ? 'batch' : 'batches'}
          </span>
        </div>
        <span className="text-border">|</span>
        {mode === 'student' ? (
          <div className="flex items-center gap-1.5 text-muted">
            <UserCheck size={13} className="text-primary" aria-hidden="true" />
            <span>
              {uniqueFacultyCount} assigned {uniqueFacultyCount === 1 ? 'faculty' : 'faculty members'}
            </span>
          </div>
        ) : (
          <>
            <div className="flex items-center gap-1.5 text-muted">
              <UserCheck size={13} className="text-primary" aria-hidden="true" />
              <span>{uniqueFacultyCount} faculty</span>
            </div>
            <span className="text-border">|</span>
            <div className="flex items-center gap-1.5 text-muted">
              <GraduationCap size={13} className="text-primary" aria-hidden="true" />
              <span>{uniqueStudentCount} students</span>
            </div>
          </>
        )}
      </div>

      {notice && (
        <Alert variant="success" onDismiss={() => setNotice('')}>
          {notice}
        </Alert>
      )}

      {mode === 'student' && addPanelOpen && (
        <div className="flex flex-col gap-3 rounded-lg border border-border bg-surface/60 p-4 sm:flex-row sm:items-end">
          <div className="min-w-0 flex-1 space-y-1">
            <label htmlFor="ba-student-join" className="text-[11px] font-semibold text-muted">
              Select organization batch to add
            </label>
            {availableBatchesForStudent.length === 0 ? (
              <p className="rounded-md border border-border bg-card px-3 py-2 text-xs text-muted">
                You already have access to all active batches in {orgName}.
              </p>
            ) : (
              <Select
                id="ba-student-join"
                value={studentJoinBatchId}
                onChange={(e) => setStudentJoinBatchId(e.target.value)}
              >
                {availableBatchesForStudent.map((b) => (
                  <option key={b.batchId} value={b.batchId}>
                    {b.batchName} ({b.departmentName})
                  </option>
                ))}
              </Select>
            )}
          </div>
          {availableBatchesForStudent.length > 0 && (
            <Button
              type="button"
              size="sm"
              variant="primary"
              className="shrink-0"
              disabled={!studentJoinBatchId}
              onClick={handleStudentAddBatch}
            >
              <Plus size={14} className="mr-1.5" />
              Add Batch
            </Button>
          )}
        </div>
      )}

      {mode === 'faculty' && addPanelOpen && batches.length > 0 && (
        <div className="grid gap-3 rounded-lg border border-border bg-surface/60 p-4 md:grid-cols-2">
          <div className="space-y-1">
            <label htmlFor="ba-fac-batch" className="text-[11px] font-semibold text-muted">
              Assigned batch
            </label>
            <Select
              id="ba-fac-batch"
              value={selectedBatchId}
              onChange={(e) => setSelectedBatchId(e.target.value)}
            >
              {batches.map((b) => (
                <option key={b.batchId} value={b.batchId}>
                  {b.batchName}
                </option>
              ))}
            </Select>
          </div>

          <div className="space-y-1">
            <label htmlFor="ba-fac-student" className="text-[11px] font-semibold text-muted">
              Add student to batch
            </label>
            <div className="flex items-center gap-2">
              <Select
                id="ba-fac-student"
                value={selectedStudentId}
                onChange={(e) => setSelectedStudentId(e.target.value)}
              >
                <option value="">Select student...</option>
                {studentCandidates.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.fullName} ({s.email})
                  </option>
                ))}
              </Select>
              <Button
                type="button"
                size="sm"
                variant="primary"
                className="shrink-0"
                disabled={!selectedStudentId}
                onClick={handleAssignStudent}
              >
                <Plus size={13} className="mr-1" />
                Add
              </Button>
            </div>
          </div>
        </div>
      )}

      {mode === 'org_admin' && addPanelOpen && batches.length > 0 && (
        <div className="grid gap-3 rounded-lg border border-border bg-surface/60 p-4 md:grid-cols-3">
          <div className="space-y-1">
            <label htmlFor="ba-batch" className="text-[11px] font-semibold text-muted">
              Target batch
            </label>
            <Select
              id="ba-batch"
              value={selectedBatchId}
              onChange={(e) => setSelectedBatchId(e.target.value)}
            >
              {batches.map((b) => (
                <option key={b.batchId} value={b.batchId}>
                  {b.batchName}
                </option>
              ))}
            </Select>
          </div>

          <div className="space-y-1">
            <label htmlFor="ba-student" className="text-[11px] font-semibold text-muted">
              Grant student access
            </label>
            <div className="flex items-center gap-2">
              <Select
                id="ba-student"
                value={selectedStudentId}
                onChange={(e) => setSelectedStudentId(e.target.value)}
              >
                <option value="">Select student...</option>
                {studentCandidates.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.fullName} ({s.email})
                  </option>
                ))}
              </Select>
              <Button
                type="button"
                size="sm"
                variant="primary"
                className="shrink-0"
                disabled={!selectedStudentId}
                onClick={handleAssignStudent}
              >
                <Plus size={13} className="mr-1" />
                Add
              </Button>
            </div>
          </div>

          <div className="space-y-1">
            <label htmlFor="ba-faculty" className="text-[11px] font-semibold text-muted">
              Assign faculty
            </label>
            <div className="flex items-center gap-2">
              <Select
                id="ba-faculty"
                value={selectedFacultyId}
                onChange={(e) => setSelectedFacultyId(e.target.value)}
              >
                <option value="">Select faculty...</option>
                {facultyCandidates.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.fullName} ({f.email})
                  </option>
                ))}
              </Select>
              <Button
                type="button"
                size="sm"
                variant="primary"
                className="shrink-0"
                disabled={!selectedFacultyId}
                onClick={handleAssignFaculty}
              >
                <Plus size={13} className="mr-1" />
                Add
              </Button>
            </div>
          </div>
        </div>
      )}

      {batches.length === 0 ? (
        <p className="rounded-md border border-border bg-surface px-4 py-3 text-xs text-muted">
          {mode === 'student'
            ? 'You are not assigned to any batch yet. Use the Add Batch button above or ask your organization admin to enroll you.'
            : 'No batches are currently linked to this profile.'}
        </p>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {batches.map((batch) => {
            const studentAttendance =
              mode === 'student'
                ? academyWorkspaceService.listAttendance({
                    batchId: batch.batchId,
                    studentId: user?.id,
                    studentEmail: user?.email,
                  })
                : []
            const presentCount = studentAttendance.filter((r) => r.status === 'present').length
            const lateCount = studentAttendance.filter((r) => r.status === 'late').length
            const batchAttendancePct =
              studentAttendance.length > 0
                ? Math.round(((presentCount + lateCount * 0.5) / studentAttendance.length) * 100)
                : null

            return (
              <div
                key={batch.batchId}
                className="flex flex-col justify-between gap-4 rounded-lg border border-border bg-surface p-4"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-foreground-strong">
                        {batch.batchName}
                      </p>
                      <p className="text-xs text-muted">
                        {batch.departmentName} | {batch.schedule}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <StatusPill tone={batch.isActive ? 'active' : 'neutral'}>
                        {batch.isActive ? 'Active' : 'Inactive'}
                      </StatusPill>
                      {mode === 'student' && (
                        <button
                          type="button"
                          onClick={() => handleStudentRemoveBatch(batch)}
                          title={`Remove ${batch.batchName}`}
                          aria-label={`Remove ${batch.batchName}`}
                          className="rounded p-1 text-muted hover:bg-danger/10 hover:text-danger"
                        >
                          <X size={13} />
                        </button>
                      )}
                    </div>
                  </div>

                  {mode === 'student' && batchAttendancePct !== null && (
                    <p className="text-[11px] font-medium text-primary">
                      Batch attendance: {batchAttendancePct}% ({presentCount}/{studentAttendance.length} sessions present)
                    </p>
                  )}
                </div>

                {(mode === 'student' || mode === 'org_admin') && (
                  <div className="space-y-1.5 border-t border-border pt-3">
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted">
                      <UserCheck size={12} className="text-primary" aria-hidden="true" />
                      <span>Assigned Faculty ({batch.faculty.length})</span>
                    </div>
                    {batch.faculty.length === 0 ? (
                      <p className="text-xs text-muted">No faculty assigned yet.</p>
                    ) : (
                      <div className="space-y-1.5">
                        {batch.faculty.map((member) => (
                          <div
                            key={`${batch.batchId}-fac-${member.email}`}
                            className="flex items-center justify-between gap-2 rounded-md border border-border bg-card px-2.5 py-1.5"
                          >
                            <div className="min-w-0">
                              <p className="truncate text-xs font-semibold text-foreground-strong">
                                {member.fullName}
                              </p>
                              <p className="truncate text-[11px] text-muted">
                                {member.email}
                                {member.subjects?.length
                                  ? ` | ${member.subjects.join(', ')}`
                                  : ''}
                              </p>
                            </div>
                            {mode === 'org_admin' && (
                              <button
                                type="button"
                                onClick={() => handleRemoveFaculty(batch, member)}
                                title={`Remove ${member.fullName}`}
                                aria-label={`Remove ${member.fullName} from ${batch.batchName}`}
                                className="rounded p-1 text-muted hover:bg-danger/10 hover:text-danger"
                              >
                                <X size={13} />
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {(mode === 'faculty' || mode === 'org_admin') && (
                  <div className="space-y-1.5 border-t border-border pt-3">
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted">
                      <Users size={12} className="text-primary" aria-hidden="true" />
                      <span>Enrolled Students ({batch.students.length})</span>
                    </div>
                    {batch.students.length === 0 ? (
                      <p className="text-xs text-muted">No students enrolled in this batch yet.</p>
                    ) : (
                      <div className="space-y-1.5">
                        {batch.students.map((student) => {
                          const att = academyWorkspaceService.getStudentAttendanceSummary({
                            studentId: student.id,
                            studentEmail: student.email,
                          })
                          return (
                            <div
                              key={`${batch.batchId}-stu-${student.email}`}
                              className="flex items-center justify-between gap-2 rounded-md border border-border bg-card px-2.5 py-1.5"
                            >
                              <div className="min-w-0">
                                <p className="truncate text-xs font-semibold text-foreground-strong">
                                  {student.fullName}
                                </p>
                                <p className="truncate text-[11px] text-muted">{student.email}</p>
                              </div>
                              <div className="flex items-center gap-2">
                                {(() => {
                                  const tone = getAttendanceRateTone(att.attendanceRate, att.totalSessions)
                                  return (
                                    <span
                                      className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-semibold tabular-nums ${tone.badgeClass}`}
                                    >
                                      {att.totalSessions > 0 ? `${att.attendanceRate}% att.` : 'No att.'}
                                    </span>
                                  )
                                })()}
                                {(mode === 'org_admin' || mode === 'faculty') && (
                                  <button
                                    type="button"
                                    onClick={() => handleRemoveStudent(batch, student)}
                                    title={`Remove ${student.fullName}`}
                                    aria-label={`Remove ${student.fullName} from ${batch.batchName}`}
                                    className="rounded p-1 text-muted hover:bg-danger/10 hover:text-danger"
                                  >
                                    <X size={13} />
                                  </button>
                                )}
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}
    </Card>
  )
}
