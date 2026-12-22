import { useMemo, useState, type FormEvent } from 'react'
import {
  BookOpen,
  Building2,
  CalendarClock,
  CheckCircle2,
  GraduationCap,
  Layers3,
  Pencil,
  Plus,
  Search,
  Trash2,
  UserCheck,
  UserPlus,
} from 'lucide-react'
import { Alert } from '@/components/ui/Alert'
import { AsyncState } from '@/components/ui/AsyncState'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Dialog } from '@/components/ui/Dialog'
import { FormField } from '@/components/ui/FormField'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { SectionHeader, StatusPill } from '@/components/dashboard/DashboardPrimitives'
import { getErrorMessage } from '@/lib/axios'
import {
  isValidIndianMobile,
  MOBILE_FORMAT_ERROR,
  MOBILE_FORMAT_HINT,
  normalizeIndianMobile,
} from '@/lib/mobile'
import {
  batchAccessService,
  type BatchAccessEntry,
  type FacultyTeachingProfile,
} from '@/services/batch-access.service'
import type { Department } from '@/services/department.service'
import { userService } from '@/services/user.service'
import type { Role } from '@/types/roles'
import type { UserSummary } from '@/types/user'

type FacultyTeachingRosterProps = {
  orgId: string
  orgName: string
  isHeftinAdmin?: boolean
  canCreateUser?: boolean
  canAssignRole?: boolean
  users: UserSummary[]
  roles: Role[]
  departments: Department[]
  orgBatches: BatchAccessEntry[]
  profiles: FacultyTeachingProfile[]
  onUpdated: () => void
}

type CombinedFacultyRow = {
  rowKey: string
  isUnassignedProfile: boolean
  profileId?: string
  userId: string
  displayName: string
  email: string
  employeeId: string | null
  status: string
  roleId: string | null
  roleLabel: string
  departmentName: string
  qualification: string
  experience: string
  subjects: string[]
  assignedBatches: Array<{
    batchId: string
    batchName: string
    departmentName: string
    schedule: string
    isActive: boolean
  }>
}

function formatSubjectFromModuleCode(code: string): string {
  return code
    .split(/[_-]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ')
}

export function FacultyTeachingRoster({
  orgId,
  orgName,
  isHeftinAdmin = false,
  canCreateUser = true,
  canAssignRole = true,
  users,
  roles,
  departments,
  orgBatches,
  profiles,
  onUpdated,
}: FacultyTeachingRosterProps) {
  const [search, setSearch] = useState('')
  const [batchFilter, setBatchFilter] = useState('all')
  const [assignmentFilter, setAssignmentFilter] = useState<'all' | 'assigned' | 'unassigned'>('all')
  const [notice, setNotice] = useState('')
  const [actionError, setActionError] = useState('')

  // Edit existing faculty user or unassigned profile
  const [editingRow, setEditingRow] = useState<CombinedFacultyRow | null>(null)
  const [editTitleOrName, setEditTitleOrName] = useState('')
  const [editRoleId, setEditRoleId] = useState('')
  const [applyProfileId, setApplyProfileId] = useState('')
  const [designation, setDesignation] = useState('')
  const [departmentName, setDepartmentName] = useState('')
  const [qualification, setQualification] = useState('')
  const [experience, setExperience] = useState('')
  const [subjectsInput, setSubjectsInput] = useState('')
  const [selectedBatchSchedules, setSelectedBatchSchedules] = useState<Record<string, string>>({})
  const [modalSaving, setModalSaving] = useState(false)
  const [modalError, setModalError] = useState('')

  // Create standalone Faculty Profile (assign now or later)
  const [createProfileOpen, setCreateProfileOpen] = useState(false)
  const [cpTitle, setCpTitle] = useState('')
  const [cpDesignation, setCpDesignation] = useState('Faculty Evaluator')
  const [cpDepartment, setCpDepartment] = useState('')
  const [cpQualification, setCpQualification] = useState('')
  const [cpExperience, setCpExperience] = useState('')
  const [cpSubjects, setCpSubjects] = useState('')
  const [cpAssignUserId, setCpAssignUserId] = useState('')
  const [cpBatchSchedules, setCpBatchSchedules] = useState<Record<string, string>>({})
  const [cpError, setCpError] = useState('')

  // Create Faculty User (assign role/profile/batches now or later)
  const [createUserOpen, setCreateUserOpen] = useState(false)
  const [cuName, setCuName] = useState('')
  const [cuEmail, setCuEmail] = useState('')
  const [cuMobile, setCuMobile] = useState('')
  const [cuEmployeeId, setCuEmployeeId] = useState('')
  const [cuPassword, setCuPassword] = useState('')
  const [cuRoleId, setCuRoleId] = useState('')
  const [cuProfileId, setCuProfileId] = useState('')
  const [cuError, setCuError] = useState('')
  const [cuSaving, setCuSaving] = useState(false)

  // Assign an unassigned Faculty Profile to an existing Faculty User
  const [assignTargetProfile, setAssignTargetProfile] = useState<CombinedFacultyRow | null>(null)
  const [assignUserId, setAssignUserId] = useState('')
  const [assignRoleId, setAssignRoleId] = useState('')
  const [assignError, setAssignError] = useState('')
  const [assignSaving, setAssignSaving] = useState(false)

  const roleById = useMemo(() => new Map(roles.map((r) => [r.id, r])), [roles])
  const deptById = useMemo(() => new Map(departments.map((d) => [d.id, d.name])), [departments])
  const staffRoles = useMemo(
    () => roles.filter((r) => r.is_active && r.audience === 'staff'),
    [roles],
  )

  const staffUsers = useMemo(
    () =>
      users.filter((u) => {
        if (!u.role) return true
        const fullRole = roleById.get(u.role.id)
        return fullRole ? fullRole.audience !== 'student' : u.role.name !== 'student'
      }),
    [users, roleById],
  )

  const unassignedProfiles = useMemo(
    () =>
      profiles.filter(
        (p) => p.assigned === false || (!p.userId.trim() && !p.email.trim()),
      ),
    [profiles],
  )

  const facultyRows = useMemo<CombinedFacultyRow[]>(() => {
    const profileByKey = new Map<string, FacultyTeachingProfile>()
    for (const p of profiles) {
      if (p.assigned === false || (!p.userId.trim() && !p.email.trim())) continue
      if (p.userId) profileByKey.set(p.userId, p)
      if (p.email.trim()) profileByKey.set(p.email.trim().toLowerCase(), p)
    }

    const seenKeys = new Set<string>()
    const rows: CombinedFacultyRow[] = []

    const addAssignedEntry = (entry: {
      userId: string
      displayName: string
      email: string
      employeeId: string | null
      status: string
      roleId?: string | null
      roleDisplayName?: string | null
    }) => {
      const emailKey = entry.email.trim().toLowerCase()
      if (seenKeys.has(entry.userId) || (emailKey && seenKeys.has(emailKey))) return
      seenKeys.add(entry.userId)
      if (emailKey) seenKeys.add(emailKey)

      const savedProfile =
        profileByKey.get(entry.userId) ?? (emailKey ? profileByKey.get(emailKey) : undefined)
      const fullRole = entry.roleId ? roleById.get(entry.roleId) : undefined

      const assignedBatches = orgBatches
        .filter((batch) => {
          const inBatchMembers = batch.faculty.some(
            (m) =>
              m.id === entry.userId ||
              (emailKey && m.email.trim().toLowerCase() === emailKey),
          )
          const inRoleScopes = Boolean(
            fullRole?.scopes.some((s) => s.type === 'batch' && s.id === batch.batchId),
          )
          return inBatchMembers || inRoleScopes
        })
        .map((batch) => ({
          batchId: batch.batchId,
          batchName: batch.batchName,
          departmentName: batch.departmentName,
          schedule: savedProfile?.teachingSchedules?.[batch.batchId] || batch.schedule,
          isActive: batch.isActive,
        }))

      const roleSubjects = (fullRole?.modules ?? [])
        .filter((m) => ['physics', 'chemistry', 'mathematics', 'biology'].includes(m.module))
        .map((m) => formatSubjectFromModuleCode(m.module))

      const batchSubjects = orgBatches
        .flatMap((b) =>
          b.faculty
            .filter(
              (m) =>
                m.id === entry.userId ||
                (emailKey && m.email.trim().toLowerCase() === emailKey),
            )
            .flatMap((m) => m.subjects ?? []),
        )
        .filter(Boolean)

      const subjects = Array.from(
        new Set([
          ...(savedProfile?.subjects ?? []),
          ...batchSubjects,
          ...roleSubjects,
        ]),
      )

      const roleDepartmentScope = fullRole?.scopes.find((s) => s.type === 'department')
      const inferredDept =
        savedProfile?.departmentName ||
        (roleDepartmentScope
          ? deptById.get(roleDepartmentScope.id) || roleDepartmentScope.name || ''
          : '') ||
        assignedBatches[0]?.departmentName ||
        ''

      rows.push({
        rowKey: `user-${entry.userId}`,
        isUnassignedProfile: false,
        profileId: savedProfile?.profileId,
        userId: entry.userId,
        displayName: savedProfile?.displayName || entry.displayName,
        email: entry.email,
        employeeId: savedProfile?.employeeId ?? entry.employeeId ?? null,
        status: entry.status,
        roleId: entry.roleId ?? null,
        roleLabel:
          entry.roleDisplayName ||
          fullRole?.display_name ||
          savedProfile?.designation ||
          'Unassigned Role',
        departmentName: inferredDept,
        qualification: savedProfile?.qualification || '',
        experience: savedProfile?.experience || '',
        subjects,
        assignedBatches,
      })
    }

    for (const u of staffUsers) {
      addAssignedEntry({
        userId: u.id,
        displayName: u.display_name,
        email: u.email,
        employeeId: u.employee_id,
        status: u.status,
        roleId: u.role?.id ?? null,
        roleDisplayName: u.role?.display_name || u.role?.name || null,
      })
    }

    for (const batch of orgBatches) {
      for (const member of batch.faculty) {
        addAssignedEntry({
          userId: member.id,
          displayName: member.fullName,
          email: member.email,
          employeeId: null,
          status: 'active',
          roleDisplayName: member.roleLabel,
        })
      }
    }

    const unassignedRows: CombinedFacultyRow[] = unassignedProfiles.map((p, idx) => {
      const profileKey = p.profileId || `unassigned-${idx}`
      const scheduleMap = p.teachingSchedules ?? {}
      const assignedBatches = orgBatches
        .filter((b) => b.batchId in scheduleMap)
        .map((b) => ({
          batchId: b.batchId,
          batchName: b.batchName,
          departmentName: b.departmentName,
          schedule: scheduleMap[b.batchId] || b.schedule,
          isActive: b.isActive,
        }))

      return {
        rowKey: `profile-${profileKey}`,
        isUnassignedProfile: true,
        profileId: profileKey,
        userId: '',
        displayName: p.profileTitle || p.displayName || 'Faculty Profile',
        email: '',
        employeeId: p.employeeId ?? null,
        status: 'unassigned',
        roleId: null,
        roleLabel: p.designation || 'Faculty',
        departmentName: p.departmentName || '',
        qualification: p.qualification || '',
        experience: p.experience || '',
        subjects: p.subjects ?? [],
        assignedBatches,
      }
    })

    return [...unassignedRows, ...rows.sort((a, b) => a.displayName.localeCompare(b.displayName))]
  }, [staffUsers, profiles, unassignedProfiles, orgBatches, roleById, deptById])

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase()
    return facultyRows.filter((row) => {
      if (assignmentFilter === 'assigned' && row.isUnassignedProfile) return false
      if (assignmentFilter === 'unassigned' && !row.isUnassignedProfile) return false
      if (batchFilter !== 'all' && !row.assignedBatches.some((b) => b.batchId === batchFilter)) {
        return false
      }
      if (!q) return true
      return (
        row.displayName.toLowerCase().includes(q) ||
        row.email.toLowerCase().includes(q) ||
        row.roleLabel.toLowerCase().includes(q) ||
        (row.employeeId?.toLowerCase().includes(q) ?? false) ||
        row.departmentName.toLowerCase().includes(q) ||
        row.subjects.some((s) => s.toLowerCase().includes(q)) ||
        row.assignedBatches.some(
          (b) =>
            b.batchName.toLowerCase().includes(q) ||
            b.schedule.toLowerCase().includes(q),
        )
      )
    })
  }, [facultyRows, assignmentFilter, batchFilter, search])

  function toggleBatchMap(
    setter: React.Dispatch<React.SetStateAction<Record<string, string>>>,
    batch: BatchAccessEntry,
  ) {
    setter((prev) => {
      if (batch.batchId in prev) {
        const next = { ...prev }
        delete next[batch.batchId]
        return next
      }
      return {
        ...prev,
        [batch.batchId]: batch.schedule || 'Mon-Fri | 09:00 AM - 12:00 PM',
      }
    })
  }

  function openEditModal(row: CombinedFacultyRow) {
    setEditingRow(row)
    setEditTitleOrName(row.displayName)
    setEditRoleId(row.roleId ?? '')
    setApplyProfileId('')
    setDesignation(row.roleLabel === 'Unassigned Role' ? 'Faculty' : row.roleLabel)
    setDepartmentName(row.departmentName)
    setQualification(row.qualification)
    setExperience(row.experience)
    setSubjectsInput(row.subjects.join(', '))
    const scheduleMap: Record<string, string> = {}
    for (const b of row.assignedBatches) {
      scheduleMap[b.batchId] = b.schedule
    }
    setSelectedBatchSchedules(scheduleMap)
    setModalError('')
  }

  function handleApplyProfileInEdit(selectedProfileId: string) {
    setApplyProfileId(selectedProfileId)
    const found = unassignedProfiles.find((p) => p.profileId === selectedProfileId)
    if (!found) return
    if (found.designation) setDesignation(found.designation)
    if (found.departmentName) setDepartmentName(found.departmentName)
    if (found.qualification) setQualification(found.qualification)
    if (found.experience) setExperience(found.experience)
    if (found.subjects?.length) setSubjectsInput(found.subjects.join(', '))
    if (found.teachingSchedules) {
      setSelectedBatchSchedules((prev) => ({
        ...prev,
        ...found.teachingSchedules,
      }))
    }
  }

  async function handleSaveFacultyDetails(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!editingRow) return

    setModalError('')
    setModalSaving(true)
    try {
      const parsedSubjects = subjectsInput
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)

      const teachingSchedules: Record<string, string> = {}
      const assignments = Object.entries(selectedBatchSchedules).map(([batchId, schedule]) => {
        const cleanSchedule = schedule.trim() || 'Schedule assigned by coordinator'
        teachingSchedules[batchId] = cleanSchedule
        return { batchId, schedule: cleanSchedule }
      })

      if (editingRow.isUnassignedProfile) {
        if (!editTitleOrName.trim()) {
          setModalError('Profile name is required.')
          setModalSaving(false)
          return
        }
        batchAccessService.saveFacultyProfile({
          profileId: editingRow.profileId,
          profileTitle: editTitleOrName.trim(),
          assigned: false,
          orgId,
          userId: '',
          email: '',
          displayName: editTitleOrName.trim(),
          employeeId: null,
          designation: designation.trim() || 'Faculty',
          departmentName: departmentName.trim(),
          qualification: qualification.trim(),
          experience: experience.trim(),
          subjects: parsedSubjects,
          teachingSchedules,
          updatedAt: new Date().toISOString(),
        })
        setNotice(`Updated unassigned faculty profile "${editTitleOrName.trim()}".`)
        setEditingRow(null)
        onUpdated()
        return
      }

      if (
        canAssignRole &&
        editRoleId &&
        editRoleId !== (editingRow.roleId ?? '')
      ) {
        await userService.assignRole(
          editingRow.userId,
          editRoleId,
          isHeftinAdmin ? orgId : undefined,
        )
      }

      const assignedRoleLabel =
        (editRoleId ? roleById.get(editRoleId)?.display_name : undefined) ||
        designation.trim() ||
        editingRow.roleLabel

      batchAccessService.saveFacultyProfile({
        profileId: editingRow.profileId,
        assigned: true,
        orgId,
        userId: editingRow.userId,
        email: editingRow.email,
        displayName: editingRow.displayName,
        employeeId: editingRow.employeeId,
        designation: assignedRoleLabel,
        departmentName: departmentName.trim(),
        qualification: qualification.trim(),
        experience: experience.trim(),
        subjects: parsedSubjects,
        teachingSchedules,
        updatedAt: new Date().toISOString(),
      })

      batchAccessService.setFacultyTeachingAssignments({
        orgId,
        faculty: {
          id: editingRow.userId,
          email: editingRow.email,
          fullName: editingRow.displayName,
          roleLabel: assignedRoleLabel,
          subjects: parsedSubjects,
        },
        assignments,
      })

      if (applyProfileId) {
        batchAccessService.deleteFacultyProfile(orgId, applyProfileId)
      }

      setNotice(`Updated faculty profile, cohorts, and schedule for ${editingRow.displayName}.`)
      setEditingRow(null)
      onUpdated()
    } catch (err) {
      setModalError(getErrorMessage(err, 'Failed to save faculty profile.'))
    } finally {
      setModalSaving(false)
    }
  }

  function openCreateProfileDialog() {
    setCpTitle('')
    setCpDesignation('Faculty Evaluator')
    setCpDepartment('')
    setCpQualification('')
    setCpExperience('')
    setCpSubjects('')
    setCpAssignUserId('')
    setCpBatchSchedules({})
    setCpError('')
    setCreateProfileOpen(true)
  }

  function handleCreateProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setCpError('')
    if (!cpTitle.trim()) {
      setCpError('Enter a profile name or title.')
      return
    }

    const parsedSubjects = cpSubjects
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)

    const teachingSchedules: Record<string, string> = {}
    const assignments = Object.entries(cpBatchSchedules).map(([batchId, schedule]) => {
      const cleanSchedule = schedule.trim() || 'Schedule assigned by coordinator'
      teachingSchedules[batchId] = cleanSchedule
      return { batchId, schedule: cleanSchedule }
    })

    const targetUser = cpAssignUserId
      ? staffUsers.find((u) => u.id === cpAssignUserId)
      : undefined

    if (targetUser) {
      batchAccessService.saveFacultyProfile({
        assigned: true,
        orgId,
        userId: targetUser.id,
        email: targetUser.email,
        displayName: targetUser.display_name,
        employeeId: targetUser.employee_id,
        designation:
          cpDesignation.trim() ||
          targetUser.role?.display_name ||
          'Faculty',
        departmentName: cpDepartment.trim(),
        qualification: cpQualification.trim(),
        experience: cpExperience.trim(),
        subjects: parsedSubjects,
        teachingSchedules,
        updatedAt: new Date().toISOString(),
      })
      batchAccessService.setFacultyTeachingAssignments({
        orgId,
        faculty: {
          id: targetUser.id,
          email: targetUser.email,
          fullName: targetUser.display_name,
          roleLabel: cpDesignation.trim() || targetUser.role?.display_name || 'Faculty',
          subjects: parsedSubjects,
        },
        assignments,
      })
      setNotice(`Faculty profile assigned to ${targetUser.display_name}.`)
    } else {
      batchAccessService.saveFacultyProfile({
        profileTitle: cpTitle.trim(),
        assigned: false,
        orgId,
        userId: '',
        email: '',
        displayName: cpTitle.trim(),
        employeeId: null,
        designation: cpDesignation.trim() || 'Faculty',
        departmentName: cpDepartment.trim(),
        qualification: cpQualification.trim(),
        experience: cpExperience.trim(),
        subjects: parsedSubjects,
        teachingSchedules,
        updatedAt: new Date().toISOString(),
      })
      setNotice(`Faculty profile "${cpTitle.trim()}" created. You can assign it to any faculty user later.`)
    }

    setCreateProfileOpen(false)
    onUpdated()
  }

  function openCreateUserDialog() {
    setCuName('')
    setCuEmail('')
    setCuMobile('')
    setCuEmployeeId('')
    setCuPassword('')
    setCuRoleId('')
    setCuProfileId('')
    setCuError('')
    setCreateUserOpen(true)
  }

  async function handleCreateUser(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setCuError('')

    if (!cuName.trim() || !cuEmail.trim() || !cuPassword.trim()) {
      setCuError('Full name, email, and temporary password are required.')
      return
    }
    if (!isValidIndianMobile(cuMobile)) {
      setCuError(MOBILE_FORMAT_ERROR)
      return
    }

    setCuSaving(true)
    try {
      const created = await userService.createUser(
        {
          display_name: cuName.trim(),
          email: cuEmail.trim(),
          mobile: normalizeIndianMobile(cuMobile),
          employee_id: cuEmployeeId.trim() || null,
          password: cuPassword,
          role_id: cuRoleId || null,
        },
        isHeftinAdmin ? orgId : undefined,
      )

      const roleLabel =
        (cuRoleId ? roleById.get(cuRoleId)?.display_name : undefined) ||
        created.role?.display_name ||
        'Faculty'

      if (cuProfileId) {
        batchAccessService.assignProfileToFacultyUser({
          orgId,
          profileId: cuProfileId,
          user: {
            id: created.id,
            email: created.email,
            display_name: created.display_name,
            employee_id: created.employee_id,
            roleLabel,
          },
        })
      } else {
        batchAccessService.saveFacultyProfile({
          assigned: true,
          orgId,
          userId: created.id,
          email: created.email,
          displayName: created.display_name,
          employeeId: created.employee_id,
          designation: cuRoleId ? roleLabel : 'Unassigned Role',
          subjects: [],
          teachingSchedules: {},
          updatedAt: new Date().toISOString(),
        })
      }

      setNotice(
        `Faculty user ${created.display_name} created${cuRoleId || cuProfileId ? '' : ' — assign a role, profile, and batches whenever ready'}.`,
      )
      setCreateUserOpen(false)
      onUpdated()
    } catch (err) {
      setCuError(getErrorMessage(err, 'Failed to create faculty user.'))
    } finally {
      setCuSaving(false)
    }
  }

  function openAssignProfileDialog(row: CombinedFacultyRow) {
    setAssignTargetProfile(row)
    setAssignUserId(staffUsers[0]?.id ?? '')
    setAssignRoleId('')
    setAssignError('')
  }

  async function handleConfirmAssignProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!assignTargetProfile?.profileId) return
    const targetUser = staffUsers.find((u) => u.id === assignUserId)
    if (!targetUser) {
      setAssignError('Select a faculty or staff user to assign this profile to.')
      return
    }

    setAssignError('')
    setAssignSaving(true)
    try {
      if (canAssignRole && assignRoleId && assignRoleId !== targetUser.role?.id) {
        await userService.assignRole(
          targetUser.id,
          assignRoleId,
          isHeftinAdmin ? orgId : undefined,
        )
      }

      const resolvedRoleLabel =
        (assignRoleId ? roleById.get(assignRoleId)?.display_name : undefined) ||
        targetUser.role?.display_name ||
        assignTargetProfile.roleLabel

      batchAccessService.assignProfileToFacultyUser({
        orgId,
        profileId: assignTargetProfile.profileId,
        user: {
          id: targetUser.id,
          email: targetUser.email,
          display_name: targetUser.display_name,
          employee_id: targetUser.employee_id,
          roleLabel: resolvedRoleLabel,
        },
      })

      setNotice(
        `Assigned profile "${assignTargetProfile.displayName}" to ${targetUser.display_name}.`,
      )
      setAssignTargetProfile(null)
      onUpdated()
    } catch (err) {
      setAssignError(getErrorMessage(err, 'Failed to assign profile to faculty user.'))
    } finally {
      setAssignSaving(false)
    }
  }

  function handleDeleteUnassignedProfile(row: CombinedFacultyRow) {
    if (!row.isUnassignedProfile || !row.profileId) return
    setActionError('')
    batchAccessService.deleteFacultyProfile(orgId, row.profileId)
    setNotice(`Removed unassigned faculty profile "${row.displayName}".`)
    onUpdated()
  }

  return (
    <Card className="space-y-4">
      <SectionHeader
        title="Organization Faculty Profiles, Batches & Schedules"
        description={`Create standalone faculty profiles or faculty users and assign roles, cohorts, and schedules within ${orgName}.`}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/25 bg-primary-soft/30 px-3 py-1 text-xs font-semibold text-primary-dark">
              <Building2 size={13} />
              {orgName}
            </span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={openCreateProfileDialog}
            >
              <Plus size={14} className="mr-1" />
              Create Faculty Profile
            </Button>
            {canCreateUser && (
              <Button type="button" size="sm" onClick={openCreateUserDialog}>
                <UserPlus size={14} className="mr-1.5" />
                Create Faculty User
              </Button>
            )}
          </div>
        }
      />

      {notice && (
        <Alert variant="success" onDismiss={() => setNotice('')}>
          {notice}
        </Alert>
      )}
      {actionError && (
        <Alert variant="error" onDismiss={() => setActionError('')}>
          {actionError}
        </Alert>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-[220px] flex-1">
          <Search
            size={14}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
          />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search faculty, profile, subject, cohort, schedule..."
            aria-label="Search faculty profiles"
            className="h-9 pl-8 text-xs"
          />
        </div>
        <Select
          aria-label="Filter by assignment status"
          value={assignmentFilter}
          onChange={(e) =>
            setAssignmentFilter(e.target.value as 'all' | 'assigned' | 'unassigned')
          }
          className="h-9 w-48 text-xs"
        >
          <option value="all">All ({facultyRows.length})</option>
          <option value="assigned">Assigned Faculty</option>
          <option value="unassigned">
            Unassigned Profiles ({unassignedProfiles.length})
          </option>
        </Select>
        <Select
          aria-label="Filter by batch or cohort"
          value={batchFilter}
          onChange={(e) => setBatchFilter(e.target.value)}
          className="h-9 w-60 text-xs"
        >
          <option value="all">All batches / cohorts ({orgBatches.length})</option>
          {orgBatches.map((batch) => (
            <option key={batch.batchId} value={batch.batchId}>
              {batch.batchName}
            </option>
          ))}
        </Select>
      </div>

      {filteredRows.length === 0 ? (
        <AsyncState
          state="empty"
          title="No matching faculty or profiles"
          description="Use Create Faculty Profile or Create Faculty User to set up profiles and assign them whenever ready."
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filteredRows.map((row) => (
            <div
              key={row.rowKey}
              className="flex flex-col justify-between gap-4 rounded-lg border border-border bg-surface p-4"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-semibold text-foreground-strong">
                        {row.displayName}
                      </h3>
                      {row.isUnassignedProfile ? (
                        <StatusPill tone="warning">Unassigned Profile</StatusPill>
                      ) : (
                        <StatusPill tone={row.status === 'active' ? 'active' : 'neutral'}>
                          {row.status}
                        </StatusPill>
                      )}
                    </div>
                    <p className="mt-0.5 truncate text-xs text-muted">
                      {row.isUnassignedProfile
                        ? 'Ready to be assigned to any faculty user in this organization'
                        : row.email}
                    </p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs">
                      <span
                        className={`inline-flex items-center gap-1 rounded px-2 py-0.5 font-medium ${
                          row.roleLabel === 'Unassigned Role'
                            ? 'bg-amber-500/10 text-amber-800'
                            : 'bg-primary-soft/35 text-primary-dark'
                        }`}
                      >
                        <UserCheck size={12} />
                        {row.roleLabel}
                      </span>
                      {row.employeeId && (
                        <span className="rounded border border-border bg-card px-2 py-0.5 font-mono text-[11px] text-muted">
                          {row.employeeId}
                        </span>
                      )}
                      {row.departmentName && (
                        <span className="rounded border border-border bg-card px-2 py-0.5 text-[11px] text-foreground">
                          {row.departmentName}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    {row.isUnassignedProfile && (
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => openAssignProfileDialog(row)}
                        disabled={staffUsers.length === 0}
                        title={
                          staffUsers.length === 0
                            ? 'Create a faculty user first to assign this profile'
                            : 'Assign this profile to a faculty user'
                        }
                      >
                        Assign to Faculty
                      </Button>
                    )}
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => openEditModal(row)}
                    >
                      <Pencil size={13} className="mr-1" />
                      Edit
                    </Button>
                    {row.isUnassignedProfile && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        aria-label={`Delete profile ${row.displayName}`}
                        onClick={() => handleDeleteUnassignedProfile(row)}
                      >
                        <Trash2 size={13} className="text-danger" />
                      </Button>
                    )}
                  </div>
                </div>

                {(row.qualification || row.experience || row.subjects.length > 0) && (
                  <div className="space-y-1.5 rounded-md border border-border/80 bg-card px-3 py-2.5 text-xs">
                    {(row.qualification || row.experience) && (
                      <p className="flex items-start gap-1.5 text-foreground">
                        <GraduationCap size={14} className="mt-0.5 shrink-0 text-primary" />
                        <span>
                          {[row.qualification, row.experience].filter(Boolean).join(' · ')}
                        </span>
                      </p>
                    )}
                    {row.subjects.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <BookOpen size={13} className="shrink-0 text-primary" />
                        {row.subjects.map((sub) => (
                          <span
                            key={sub}
                            className="rounded-full border border-border bg-surface px-2 py-0.5 text-[11px] font-medium text-foreground"
                          >
                            {sub}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                <div className="space-y-2">
                  <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted">
                    <Layers3 size={13} className="text-primary" />
                    Batches / Cohorts Teaching &amp; Schedule ({row.assignedBatches.length})
                  </p>
                  {row.assignedBatches.length === 0 ? (
                    <p className="rounded-md border border-dashed border-border bg-card/60 px-3 py-2 text-xs text-muted">
                      No teaching batches assigned yet in {orgName}.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {row.assignedBatches.map((batch) => (
                        <div
                          key={batch.batchId}
                          className="rounded-md border border-border bg-card px-3 py-2 text-xs"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-semibold text-foreground-strong">
                              {batch.batchName}
                            </span>
                            <span className="text-[11px] text-muted">{batch.departmentName}</span>
                          </div>
                          <p className="mt-1 inline-flex items-center gap-1.5 font-medium text-primary-dark">
                            <CalendarClock size={12} />
                            {batch.schedule}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Edit existing Faculty User or Unassigned Profile */}
      <Dialog
        open={Boolean(editingRow)}
        onClose={() => {
          if (!modalSaving) setEditingRow(null)
        }}
        title={
          editingRow?.isUnassignedProfile
            ? 'Edit unassigned faculty profile'
            : 'Edit faculty profile, role & schedule'
        }
        description={
          editingRow
            ? `${editingRow.displayName}${editingRow.email ? ` (${editingRow.email})` : ''} · ${orgName}`
            : undefined
        }
        className="max-w-2xl"
      >
        {editingRow && (
          <form onSubmit={(e) => void handleSaveFacultyDetails(e)} className="space-y-4">
            {modalError && <Alert variant="error">{modalError}</Alert>}

            {editingRow.isUnassignedProfile && (
              <FormField label="Profile title *" htmlFor="edit-profile-title">
                <Input
                  id="edit-profile-title"
                  value={editTitleOrName}
                  onChange={(e) => setEditTitleOrName(e.target.value)}
                  required
                />
              </FormField>
            )}

            {!editingRow.isUnassignedProfile && (
              <div className="grid gap-3 sm:grid-cols-2">
                {canAssignRole && staffRoles.length > 0 && (
                  <FormField label="Assigned Staff Role" htmlFor="edit-staff-role">
                    <Select
                      id="edit-staff-role"
                      value={editRoleId}
                      onChange={(e) => setEditRoleId(e.target.value)}
                    >
                      <option value="">Keep current / assign later</option>
                      {staffRoles.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.display_name}
                        </option>
                      ))}
                    </Select>
                  </FormField>
                )}
                {unassignedProfiles.length > 0 && (
                  <FormField label="Apply Saved Faculty Profile" htmlFor="edit-apply-profile">
                    <Select
                      id="edit-apply-profile"
                      value={applyProfileId}
                      onChange={(e) => handleApplyProfileInEdit(e.target.value)}
                    >
                      <option value="">Select unassigned profile...</option>
                      {unassignedProfiles.map((p) => (
                        <option key={p.profileId} value={p.profileId}>
                          {p.profileTitle || p.displayName} ({p.designation})
                        </option>
                      ))}
                    </Select>
                  </FormField>
                )}
              </div>
            )}

            <div className="grid gap-3 sm:grid-cols-2">
              <FormField label="Role / Designation" htmlFor="faculty-designation">
                <Input
                  id="faculty-designation"
                  value={designation}
                  onChange={(e) => setDesignation(e.target.value)}
                  placeholder="e.g. Faculty Evaluator / HOD"
                />
              </FormField>
              <FormField label="Primary Department" htmlFor="faculty-dept">
                {departments.length > 0 ? (
                  <Select
                    id="faculty-dept"
                    value={departmentName}
                    onChange={(e) => setDepartmentName(e.target.value)}
                  >
                    <option value="">Select department...</option>
                    {departments.map((d) => (
                      <option key={d.id} value={d.name}>
                        {d.name}
                      </option>
                    ))}
                  </Select>
                ) : (
                  <Input
                    id="faculty-dept"
                    value={departmentName}
                    onChange={(e) => setDepartmentName(e.target.value)}
                    placeholder="e.g. General Studies & Polity"
                  />
                )}
              </FormField>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <FormField label="Qualification / Specialization" htmlFor="faculty-qual">
                <Input
                  id="faculty-qual"
                  value={qualification}
                  onChange={(e) => setQualification(e.target.value)}
                  placeholder="e.g. M.Sc. Physics · UPSC Mentor"
                />
              </FormField>
              <FormField label="Teaching Experience" htmlFor="faculty-exp">
                <Input
                  id="faculty-exp"
                  value={experience}
                  onChange={(e) => setExperience(e.target.value)}
                  placeholder="e.g. 6 years"
                />
              </FormField>
            </div>

            <FormField
              label="Subjects / Modules Taught"
              htmlFor="faculty-subjects"
              hint="Comma-separated list of subjects taught in this organization."
            >
              <Input
                id="faculty-subjects"
                value={subjectsInput}
                onChange={(e) => setSubjectsInput(e.target.value)}
                placeholder="e.g. Indian Polity, Economy, General Studies"
              />
            </FormField>

            <div className="space-y-2.5 border-t border-border pt-3">
              <div className="flex items-center justify-between">
                <p className="text-sm font-semibold text-foreground-strong">
                  Batches / Cohorts Teaching &amp; Schedule ({orgName})
                </p>
                <span className="text-xs text-muted">
                  {Object.keys(selectedBatchSchedules).length} selected
                </span>
              </div>

              {orgBatches.length === 0 ? (
                <p className="rounded-md border border-dashed border-border p-3 text-xs text-muted">
                  No batches created yet for {orgName}. Create batches under Batches first.
                </p>
              ) : (
                <div className="max-h-60 space-y-2 overflow-y-auto pr-1">
                  {orgBatches.map((batch) => {
                    const checked = batch.batchId in selectedBatchSchedules
                    return (
                      <div
                        key={batch.batchId}
                        className={`rounded-md border p-3 transition-colors ${
                          checked
                            ? 'border-primary bg-primary-soft/20'
                            : 'border-border bg-surface'
                        }`}
                      >
                        <label className="flex cursor-pointer items-center justify-between gap-2 text-sm">
                          <span className="flex items-center gap-2 font-medium text-foreground-strong">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleBatchMap(setSelectedBatchSchedules, batch)}
                              className="size-4 accent-primary"
                            />
                            {batch.batchName}
                          </span>
                          <span className="text-xs text-muted">{batch.departmentName}</span>
                        </label>
                        {checked && (
                          <div className="mt-2.5 pl-6">
                            <label
                              htmlFor={`edit-sched-${batch.batchId}`}
                              className="mb-1 block text-xs font-medium text-muted"
                            >
                              Teaching schedule for this cohort
                            </label>
                            <Input
                              id={`edit-sched-${batch.batchId}`}
                              value={selectedBatchSchedules[batch.batchId] ?? ''}
                              onChange={(e) =>
                                setSelectedBatchSchedules((prev) => ({
                                  ...prev,
                                  [batch.batchId]: e.target.value,
                                }))
                              }
                              placeholder="e.g. Mon-Fri | 09:00 AM - 12:00 PM"
                              className="h-9 text-xs"
                            />
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2 border-t border-border pt-3">
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditingRow(null)}
                disabled={modalSaving}
              >
                Cancel
              </Button>
              <Button type="submit" loading={modalSaving}>
                <CheckCircle2 size={15} className="mr-1.5" />
                Save profile &amp; schedule
              </Button>
            </div>
          </form>
        )}
      </Dialog>

      {/* Create Faculty Profile (assign now or later) */}
      <Dialog
        open={createProfileOpen}
        onClose={() => setCreateProfileOpen(false)}
        title="Create faculty profile"
        description={`Create a reusable faculty profile with cohorts and teaching schedule for ${orgName}. You can assign it to a faculty user now or later.`}
        className="max-w-2xl"
      >
        <form onSubmit={handleCreateProfile} className="space-y-4">
          {cpError && <Alert variant="error">{cpError}</Alert>}

          <div className="grid gap-3 sm:grid-cols-2">
            <FormField label="Profile name / title *" htmlFor="cp-title">
              <Input
                id="cp-title"
                value={cpTitle}
                onChange={(e) => setCpTitle(e.target.value)}
                placeholder="e.g. Senior Polity Faculty Profile"
                required
              />
            </FormField>
            <FormField label="Assign to faculty user (optional)" htmlFor="cp-user">
              <Select
                id="cp-user"
                value={cpAssignUserId}
                onChange={(e) => setCpAssignUserId(e.target.value)}
              >
                <option value="">Keep unassigned (assign later)</option>
                {staffUsers.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.display_name} ({u.email})
                  </option>
                ))}
              </Select>
            </FormField>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <FormField label="Role / Designation" htmlFor="cp-designation">
              <Input
                id="cp-designation"
                value={cpDesignation}
                onChange={(e) => setCpDesignation(e.target.value)}
                placeholder="e.g. Teacher / Faculty Evaluator"
              />
            </FormField>
            <FormField label="Primary Department" htmlFor="cp-department">
              {departments.length > 0 ? (
                <Select
                  id="cp-department"
                  value={cpDepartment}
                  onChange={(e) => setCpDepartment(e.target.value)}
                >
                  <option value="">Select department...</option>
                  {departments.map((d) => (
                    <option key={d.id} value={d.name}>
                      {d.name}
                    </option>
                  ))}
                </Select>
              ) : (
                <Input
                  id="cp-department"
                  value={cpDepartment}
                  onChange={(e) => setCpDepartment(e.target.value)}
                  placeholder="e.g. General Studies & Polity"
                />
              )}
            </FormField>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <FormField label="Qualification / Specialization" htmlFor="cp-qualification">
              <Input
                id="cp-qualification"
                value={cpQualification}
                onChange={(e) => setCpQualification(e.target.value)}
                placeholder="e.g. Ph.D. Polity · Mains Mentor"
              />
            </FormField>
            <FormField label="Teaching Experience" htmlFor="cp-experience">
              <Input
                id="cp-experience"
                value={cpExperience}
                onChange={(e) => setCpExperience(e.target.value)}
                placeholder="e.g. 5 years"
              />
            </FormField>
          </div>

          <FormField
            label="Subjects / Modules Taught"
            htmlFor="cp-subjects"
            hint="Comma-separated subjects."
          >
            <Input
              id="cp-subjects"
              value={cpSubjects}
              onChange={(e) => setCpSubjects(e.target.value)}
              placeholder="e.g. Indian Polity, Governance, Ethics"
            />
          </FormField>

          <div className="space-y-2 border-t border-border pt-3">
            <div className="flex items-center justify-between">
              <p className="text-sm font-semibold text-foreground-strong">
                Batches / Cohorts &amp; Schedule ({orgName})
              </p>
              <span className="text-xs text-muted">
                {Object.keys(cpBatchSchedules).length} selected
              </span>
            </div>
            {orgBatches.length === 0 ? (
              <p className="rounded-md border border-dashed border-border p-3 text-xs text-muted">
                No batches in {orgName} yet. You can save the profile now and assign batches later.
              </p>
            ) : (
              <div className="max-h-56 space-y-2 overflow-y-auto pr-1">
                {orgBatches.map((batch) => {
                  const checked = batch.batchId in cpBatchSchedules
                  return (
                    <div
                      key={batch.batchId}
                      className={`rounded-md border p-3 transition-colors ${
                        checked
                          ? 'border-primary bg-primary-soft/20'
                          : 'border-border bg-surface'
                      }`}
                    >
                      <label className="flex cursor-pointer items-center justify-between gap-2 text-sm">
                        <span className="flex items-center gap-2 font-medium text-foreground-strong">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleBatchMap(setCpBatchSchedules, batch)}
                            className="size-4 accent-primary"
                          />
                          {batch.batchName}
                        </span>
                        <span className="text-xs text-muted">{batch.departmentName}</span>
                      </label>
                      {checked && (
                        <div className="mt-2.5 pl-6">
                          <Input
                            value={cpBatchSchedules[batch.batchId] ?? ''}
                            onChange={(e) =>
                              setCpBatchSchedules((prev) => ({
                                ...prev,
                                [batch.batchId]: e.target.value,
                              }))
                            }
                            placeholder="Mon-Fri | 09:00 AM - 12:00 PM"
                            className="h-9 text-xs"
                          />
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2 border-t border-border pt-3">
            <Button type="button" variant="outline" onClick={() => setCreateProfileOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">
              <CheckCircle2 size={15} className="mr-1.5" />
              Save faculty profile
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Create Faculty User (role / profile / batches optional — assign later) */}
      <Dialog
        open={createUserOpen}
        onClose={() => {
          if (!cuSaving) setCreateUserOpen(false)
        }}
        title="Create faculty user"
        description={`Create a faculty account in ${orgName}. Assigning a role, faculty profile, and batches can be done now or later.`}
        className="max-w-lg"
      >
        <form onSubmit={(e) => void handleCreateUser(e)} className="space-y-4">
          {cuError && <Alert variant="error">{cuError}</Alert>}

          <div className="grid gap-3 sm:grid-cols-2">
            <FormField label="Full name *" htmlFor="cu-name">
              <Input
                id="cu-name"
                value={cuName}
                onChange={(e) => setCuName(e.target.value)}
                placeholder="Dr. Kavita Menon"
                required
              />
            </FormField>
            <FormField label="Employee ID (optional)" htmlFor="cu-emp">
              <Input
                id="cu-emp"
                value={cuEmployeeId}
                onChange={(e) => setCuEmployeeId(e.target.value)}
                placeholder="EMP-FAC-09"
              />
            </FormField>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <FormField label="Email *" htmlFor="cu-email">
              <Input
                id="cu-email"
                type="email"
                value={cuEmail}
                onChange={(e) => setCuEmail(e.target.value)}
                placeholder="kavita@academy.edu"
                required
              />
            </FormField>
            <FormField
              label="Mobile (optional)"
              htmlFor="cu-mobile"
              hint={MOBILE_FORMAT_HINT}
            >
              <Input
                id="cu-mobile"
                type="tel"
                value={cuMobile}
                onChange={(e) => setCuMobile(e.target.value)}
                placeholder="+91 98100 10001"
              />
            </FormField>
          </div>

          <FormField label="Temporary password *" htmlFor="cu-password">
            <Input
              id="cu-password"
              type="password"
              value={cuPassword}
              onChange={(e) => setCuPassword(e.target.value)}
              placeholder="Minimum 8 characters"
              required
            />
          </FormField>

          <div className="grid gap-3 sm:grid-cols-2">
            {canAssignRole && (
              <FormField label="Staff role (optional)" htmlFor="cu-role">
                <Select
                  id="cu-role"
                  value={cuRoleId}
                  onChange={(e) => setCuRoleId(e.target.value)}
                >
                  <option value="">Assign role later</option>
                  {staffRoles.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.display_name}
                    </option>
                  ))}
                </Select>
              </FormField>
            )}
            <FormField label="Faculty profile (optional)" htmlFor="cu-profile">
              <Select
                id="cu-profile"
                value={cuProfileId}
                onChange={(e) => setCuProfileId(e.target.value)}
              >
                <option value="">Assign profile later</option>
                {unassignedProfiles.map((p) => (
                  <option key={p.profileId} value={p.profileId}>
                    {p.profileTitle || p.displayName} ({p.designation})
                  </option>
                ))}
              </Select>
            </FormField>
          </div>

          <div className="flex justify-end gap-2 border-t border-border pt-3">
            <Button
              type="button"
              variant="outline"
              onClick={() => setCreateUserOpen(false)}
              disabled={cuSaving}
            >
              Cancel
            </Button>
            <Button type="submit" loading={cuSaving}>
              <UserPlus size={15} className="mr-1.5" />
              Create faculty user
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Assign an Unassigned Faculty Profile to an existing Faculty User */}
      <Dialog
        open={Boolean(assignTargetProfile)}
        onClose={() => {
          if (!assignSaving) setAssignTargetProfile(null)
        }}
        title="Assign faculty profile to user"
        description={
          assignTargetProfile
            ? `Bind "${assignTargetProfile.displayName}" (${assignTargetProfile.assignedBatches.length} cohort${assignTargetProfile.assignedBatches.length === 1 ? '' : 's'}) to a faculty user in ${orgName}.`
            : undefined
        }
        className="max-w-md"
      >
        {assignTargetProfile && (
          <form onSubmit={(e) => void handleConfirmAssignProfile(e)} className="space-y-4">
            {assignError && <Alert variant="error">{assignError}</Alert>}

            <FormField label="Select faculty / staff user *" htmlFor="assign-target-user">
              <Select
                id="assign-target-user"
                value={assignUserId}
                onChange={(e) => setAssignUserId(e.target.value)}
                required
              >
                <option value="">Select user...</option>
                {staffUsers.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.display_name} ({u.email})
                  </option>
                ))}
              </Select>
            </FormField>

            {canAssignRole && staffRoles.length > 0 && (
              <FormField
                label="Assign / update staff role (optional)"
                htmlFor="assign-target-role"
              >
                <Select
                  id="assign-target-role"
                  value={assignRoleId}
                  onChange={(e) => setAssignRoleId(e.target.value)}
                >
                  <option value="">Keep user's existing role</option>
                  {staffRoles.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.display_name}
                    </option>
                  ))}
                </Select>
              </FormField>
            )}

            <div className="flex justify-end gap-2 border-t border-border pt-3">
              <Button
                type="button"
                variant="outline"
                onClick={() => setAssignTargetProfile(null)}
                disabled={assignSaving}
              >
                Cancel
              </Button>
              <Button type="submit" loading={assignSaving}>
                <CheckCircle2 size={15} className="mr-1.5" />
                Assign profile
              </Button>
            </div>
          </form>
        )}
      </Dialog>
    </Card>
  )
}
