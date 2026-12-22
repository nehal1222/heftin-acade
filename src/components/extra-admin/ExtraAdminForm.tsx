import { useState, type FormEvent } from 'react'
import { CalendarClock, CheckCircle2, Layers3 } from 'lucide-react'

import type {
  CreateExtraAdminRoleRequest,
  CreateExtraAdminUserRequest,
  ExtraAdminType,
  OrganizationCeiling,
  RoleModuleIn,
  StaffFacultyMeta,
} from '@/types/extra-admin'
import type { BatchAccessEntry } from '@/services/batch-access.service'
import type { Department } from '@/services/department.service'

import { ExtraAdminRightsSelector } from '@/components/extra-admin/ExtraAdminRightsSelector'
import { Input } from '@/components/ui/Input'
import { Button } from '@/components/ui/Button'
import { Dialog } from '@/components/ui/Dialog'
import { FormField } from '@/components/ui/FormField'
import { Alert } from '@/components/ui/Alert'
import { Select } from '@/components/ui/Select'
import { slugifyRoleName, isReservedRoleName } from '@/lib/role-name'
import {
  isValidIndianMobile,
  MOBILE_FORMAT_ERROR,
  MOBILE_FORMAT_HINT,
  normalizeIndianMobile,
} from '@/lib/mobile'

type ExtraAdminFormProps = {
  ceiling: OrganizationCeiling
  orgName?: string
  orgBatches?: BatchAccessEntry[]
  departments?: Department[]
  onSubmit: (values: {
    role: CreateExtraAdminRoleRequest
    user: Omit<CreateExtraAdminUserRequest, 'role_id'>
    adminType: ExtraAdminType
    facultyMeta: StaffFacultyMeta
  }) => void
  isSubmitting?: boolean
  pendingRetry?: boolean
  fieldErrors?: Record<string, string>
}

const STAFF_ROLE_TEMPLATES: {
  value: ExtraAdminType
  label: string
}[] = [
  { value: 'hod', label: 'HOD' },
  { value: 'teacher', label: 'Teacher' },
  { value: 'invigilator', label: 'Invigilator' },
  { value: 'exam_coordinator', label: 'Exam Coordinator' },
]

export function ExtraAdminForm({
  ceiling,
  orgName = 'Organization',
  orgBatches = [],
  departments = [],
  onSubmit,
  isSubmitting = false,
  pendingRetry = false,
  fieldErrors = {},
}: ExtraAdminFormProps) {
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [mobile, setMobile] = useState('')
  const [employeeId, setEmployeeId] = useState('')
  const [password, setPassword] = useState('')
  const [qualification, setQualification] = useState('')
  const [experience, setExperience] = useState('')
  const [departmentName, setDepartmentName] = useState('')
  const [selectedBatchSchedules, setSelectedBatchSchedules] = useState<Record<string, string>>({})
  const [adminType, setAdminType] =
    useState<ExtraAdminType>('teacher')
  const [roleDisplayName, setRoleDisplayName] = useState('Teacher')

  const [selectedModules, setSelectedModules] =
    useState<RoleModuleIn[]>([])

  const [formError, setFormError] = useState('')
  const [reviewPayload, setReviewPayload] = useState<{
    role: CreateExtraAdminRoleRequest
    user: Omit<CreateExtraAdminUserRequest, 'role_id'>
    adminType: ExtraAdminType
    facultyMeta: StaffFacultyMeta
  } | null>(null)

  function toggleBatchSelection(batch: BatchAccessEntry) {
    setSelectedBatchSchedules((prev) => {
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

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (isSubmitting) return

    setFormError('')

    if (!fullName.trim()) {
      setFormError('Please enter the full name.')
      return
    }

    if (!email.trim()) {
      setFormError('Please enter the email address.')
      return
    }

    if (!isValidIndianMobile(mobile)) {
      setFormError(MOBILE_FORMAT_ERROR)
      return
    }

    const technicalRoleName = slugifyRoleName(roleDisplayName)
    if (isReservedRoleName(technicalRoleName)) {
      setFormError('This role name is reserved.')
      return
    }

    const allowedModules = ceiling.items.filter(
      (module) =>
        module.is_active &&
        (module.kind === 'subject' ||
          module.kind === 'capability'),
    )

    const safeModules: RoleModuleIn[] = selectedModules.flatMap(
      (selected): RoleModuleIn[] => {
        if (
          selected.level === null ||
          selected.custom_module_id !== null
        ) {
          return []
        }

        const module = allowedModules.find(
          (item) => item.code === selected.module,
        )

        const validLevel = module?.levels.find(
          (level) =>
            level.code === selected.level &&
            level.audience === 'staff',
        )

        if (!module || !validLevel) {
          return []
        }

        return [
          {
            module: selected.module,
            level: selected.level,
            custom_module_id: null,
          },
        ]
      },
    )

    const uniqueModules = safeModules.filter(
      (item, index, items) =>
        items.findIndex(
          (other) => other.module === item.module,
        ) === index,
    )

    if (
      uniqueModules.length === 0 ||
      uniqueModules.length !== selectedModules.length
    ) {
      setFormError(
        'Please select at least one valid staff access level available to your organization.',
      )
      return
    }

    const roleLabel =
      STAFF_ROLE_TEMPLATES.find((item) => item.value === adminType)?.label ??
      adminType

    const teachingAssignments = Object.entries(selectedBatchSchedules).map(
      ([batchId, schedule]) => ({
        batchId,
        schedule: schedule.trim() || 'Schedule assigned by coordinator',
      }),
    )

    const role: CreateExtraAdminRoleRequest = {
      name: technicalRoleName,
      display_name: roleDisplayName.trim() || roleLabel,
      description: `${roleLabel} custom staff role`,
      audience: 'staff',
      modules: uniqueModules,
      scopes: teachingAssignments.map((a) => ({ type: 'batch', id: a.batchId })),
    }

    const user: Omit<CreateExtraAdminUserRequest, 'role_id'> = {
      display_name: fullName.trim(),
      email: email.trim(),
      mobile: normalizeIndianMobile(mobile),
      employee_id: employeeId.trim() || null,
      password,
    }

    setReviewPayload({
      role,
      user,
      adminType,
      facultyMeta: {
        qualification: qualification.trim(),
        experience: experience.trim(),
        departmentName: departmentName.trim(),
        teachingAssignments,
      },
    })
  }

  function handleConfirmCreate() {
    if (!reviewPayload || isSubmitting) return
    const payload = reviewPayload
    setReviewPayload(null)
    onSubmit(payload)
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2">
        {!pendingRetry && (
          <FormField label="Staff role template" htmlFor="extra-admin-role-template">
            <Select
              id="extra-admin-role-template"
              value={adminType}
              disabled={isSubmitting}
              onChange={(event) => {
                const nextType = event.target.value as ExtraAdminType
                const tpl = STAFF_ROLE_TEMPLATES.find((t) => t.value === nextType)
                setAdminType(nextType)
                if (tpl) setRoleDisplayName(tpl.label)
              }}
            >
              {STAFF_ROLE_TEMPLATES.map((type) => (
                <option key={type.value} value={type.value}>
                  {type.label}
                </option>
              ))}
            </Select>
          </FormField>
        )}
        <FormField
          label="Role name"
          htmlFor="extra-admin-role-name"
          error={fieldErrors.name}
          className={pendingRetry ? 'sm:col-span-2' : undefined}
        >
          {pendingRetry ? (
            <div id="extra-admin-role-name" className="rounded-control border border-border bg-surface px-3 py-2 text-foreground">
              {roleDisplayName}
            </div>
          ) : (
            <Input id="extra-admin-role-name" value={roleDisplayName} onChange={(event) => setRoleDisplayName(event.target.value)} disabled={isSubmitting} required />
          )}
        </FormField>
        <div className="space-y-2">
          <label
            htmlFor="extra-admin-name"
            className="text-sm font-medium"
          >
            Full name
          </label>

          <Input
            id="extra-admin-name"
            name="display_name"
            autoComplete="name"
            required
            value={fullName}
            onChange={(event) => setFullName(event.target.value)}
            disabled={isSubmitting}
            className="w-full rounded-control border border-border bg-surface px-3 py-2 text-foreground"
            placeholder="Enter full name"
          />
        </div>

        <FormField label="Email address" htmlFor="extra-admin-email" error={fieldErrors.email}>
          <Input
            id="extra-admin-email"
            name="email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            disabled={isSubmitting}
            className="w-full rounded-control border border-border bg-surface px-3 py-2 text-foreground"
            placeholder="name@example.com"
          />
        </FormField>

        <FormField
          label="Mobile number (optional)"
          htmlFor="extra-admin-mobile"
          error={fieldErrors.mobile}
          hint={MOBILE_FORMAT_HINT}
        >
          <Input
            id="extra-admin-mobile"
            name="mobile"
            type="tel"
            autoComplete="tel"
            value={mobile}
            onChange={(event) => setMobile(event.target.value)}
            disabled={isSubmitting}
            placeholder="+91 98100 10001"
          />
        </FormField>

        <FormField label="Employee ID (optional)" htmlFor="extra-admin-employee-id">
          <Input
            id="extra-admin-employee-id"
            value={employeeId}
            onChange={(event) => setEmployeeId(event.target.value)}
            disabled={isSubmitting}
            placeholder="e.g. EMP-FAC-04"
          />
        </FormField>

        <FormField label="Temporary password" htmlFor="extra-admin-password" error={fieldErrors.password} className="sm:col-span-2">
          <Input
            id="extra-admin-password"
            name="password"
            type="password"
            autoComplete="new-password"
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            disabled={isSubmitting}
            className="w-full rounded-control border border-border bg-surface px-3 py-2 text-foreground"
            placeholder="Enter temporary password"
          />
        </FormField>
      </div>

      {!pendingRetry && (
        <div className="space-y-4 rounded-lg border border-border bg-surface p-4">
          <div>
            <p className="text-sm font-semibold text-foreground-strong">
              Faculty Profile &amp; Teaching Schedule ({orgName})
            </p>
            <p className="text-xs text-muted">
              Record academic profile details and assign batches/cohorts with their teaching schedule within {orgName}.
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <FormField label="Primary Department" htmlFor="extra-admin-department">
              {departments.length > 0 ? (
                <Select
                  id="extra-admin-department"
                  value={departmentName}
                  onChange={(e) => setDepartmentName(e.target.value)}
                  disabled={isSubmitting}
                >
                  <option value="">Select department...</option>
                  {departments.map((dept) => (
                    <option key={dept.id} value={dept.name}>
                      {dept.name}
                    </option>
                  ))}
                </Select>
              ) : (
                <Input
                  id="extra-admin-department"
                  value={departmentName}
                  onChange={(e) => setDepartmentName(e.target.value)}
                  disabled={isSubmitting}
                  placeholder="e.g. General Studies"
                />
              )}
            </FormField>
            <FormField label="Qualification / Specialization" htmlFor="extra-admin-qualification">
              <Input
                id="extra-admin-qualification"
                value={qualification}
                onChange={(e) => setQualification(e.target.value)}
                disabled={isSubmitting}
                placeholder="e.g. M.A. Polity · UPSC Mentor"
              />
            </FormField>
            <FormField label="Teaching Experience" htmlFor="extra-admin-experience">
              <Input
                id="extra-admin-experience"
                value={experience}
                onChange={(e) => setExperience(e.target.value)}
                disabled={isSubmitting}
                placeholder="e.g. 6 years"
              />
            </FormField>
          </div>

          <div className="space-y-2 border-t border-border pt-3">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted">
                <Layers3 size={13} className="text-primary" />
                Batches / Cohorts Teaching &amp; Schedule
              </span>
              <span className="text-xs text-muted">
                {Object.keys(selectedBatchSchedules).length} selected
              </span>
            </div>

            {orgBatches.length === 0 ? (
              <p className="rounded-md border border-dashed border-border bg-card px-3 py-2.5 text-xs text-muted">
                No batches found yet for {orgName}. You can still create the staff profile now and assign batches later.
              </p>
            ) : (
              <div className="grid gap-2 sm:grid-cols-2">
                {orgBatches.map((batch) => {
                  const checked = batch.batchId in selectedBatchSchedules
                  return (
                    <div
                      key={batch.batchId}
                      className={`rounded-md border p-3 transition-colors ${
                        checked
                          ? 'border-primary bg-primary-soft/25'
                          : 'border-border bg-card'
                      }`}
                    >
                      <label className="flex cursor-pointer items-start justify-between gap-2 text-xs">
                        <span className="flex items-start gap-2">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleBatchSelection(batch)}
                            disabled={isSubmitting}
                            className="mt-0.5 size-4 accent-primary"
                          />
                          <span>
                            <span className="block font-semibold text-foreground-strong">
                              {batch.batchName}
                            </span>
                            <span className="block text-[11px] text-muted">
                              {batch.departmentName}
                            </span>
                          </span>
                        </span>
                      </label>
                      {checked ? (
                        <div className="mt-2.5 pl-6">
                          <label
                            htmlFor={`prov-sched-${batch.batchId}`}
                            className="mb-1 flex items-center gap-1 text-[11px] font-medium text-muted"
                          >
                            <CalendarClock size={11} />
                            Teaching schedule
                          </label>
                          <Input
                            id={`prov-sched-${batch.batchId}`}
                            value={selectedBatchSchedules[batch.batchId] ?? ''}
                            onChange={(e) =>
                              setSelectedBatchSchedules((prev) => ({
                                ...prev,
                                [batch.batchId]: e.target.value,
                              }))
                            }
                            disabled={isSubmitting}
                            placeholder="Mon-Fri | 09:00 AM - 12:00 PM"
                            className="h-8 text-xs"
                          />
                        </div>
                      ) : (
                        <p className="mt-1.5 pl-6 text-[11px] text-muted">
                          Schedule: {batch.schedule}
                        </p>
                      )}
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {!pendingRetry && (
        <ExtraAdminRightsSelector
          ceiling={ceiling}
          selectedModules={selectedModules}
          onChange={(modules) => {
            setSelectedModules(modules)
            setFormError('')
          }}
          disabled={isSubmitting}
        />
      )}

      {formError && <Alert variant="error">{formError}</Alert>}

      <Button
        type="submit"
        disabled={isSubmitting || selectedModules.length === 0}
      >
        {isSubmitting ? 'Creating staff...' : 'Create staff role & user'}
      </Button>

      <Dialog
        open={Boolean(reviewPayload)}
        onClose={() => {
          if (!isSubmitting) setReviewPayload(null)
        }}
        title="Review staff role & user details"
        description="Recheck everything you entered below. Go back to edit if any mistake is present."
        className="max-w-2xl"
      >
        {reviewPayload && (
          <div className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-lg border border-border bg-surface p-4 space-y-2.5">
                <p className="text-xs font-semibold uppercase tracking-wide text-primary">
                  Staff Role
                </p>
                <div>
                  <p className="text-xs font-medium text-muted">Role display name</p>
                  <p className="mt-0.5 text-base font-semibold text-foreground-strong">
                    {reviewPayload.role.display_name}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-medium text-muted">Role slug / template</p>
                  <p className="mt-0.5 font-mono text-sm text-foreground">
                    {reviewPayload.role.name} ({reviewPayload.adminType})
                  </p>
                </div>
              </div>

              <div className="rounded-lg border border-border bg-surface p-4 space-y-2.5">
                <p className="text-xs font-semibold uppercase tracking-wide text-primary">
                  Staff Account
                </p>
                <div>
                  <p className="text-xs font-medium text-muted">Full name</p>
                  <p className="mt-0.5 text-base font-semibold text-foreground-strong">
                    {reviewPayload.user.display_name}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-medium text-muted">Email address</p>
                  <p className="mt-0.5 break-all text-sm font-medium text-foreground">
                    {reviewPayload.user.email}
                  </p>
                </div>
                <div className="flex flex-wrap gap-6">
                  <div>
                    <p className="text-xs font-medium text-muted">Mobile</p>
                    <p className="mt-0.5 text-sm text-foreground">
                      {reviewPayload.user.mobile || 'Not provided'}
                    </p>
                  </div>
                  {reviewPayload.user.employee_id && (
                    <div>
                      <p className="text-xs font-medium text-muted">Employee ID</p>
                      <p className="mt-0.5 font-mono text-sm text-foreground">
                        {reviewPayload.user.employee_id}
                      </p>
                    </div>
                  )}
                  <div>
                    <p className="text-xs font-medium text-muted">Temporary password</p>
                    <p className="mt-0.5 font-mono text-sm text-foreground">
                      {'•'.repeat(Math.min(12, reviewPayload.user.password.length || 8))}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {(reviewPayload.facultyMeta.departmentName ||
              reviewPayload.facultyMeta.qualification ||
              reviewPayload.facultyMeta.experience ||
              reviewPayload.facultyMeta.teachingAssignments.length > 0) && (
              <div className="rounded-lg border border-border bg-surface p-4 space-y-2.5">
                <p className="text-xs font-semibold uppercase tracking-wide text-primary">
                  Faculty Profile &amp; Teaching Schedule ({orgName})
                </p>
                <div className="flex flex-wrap gap-4 text-xs text-foreground">
                  {reviewPayload.facultyMeta.departmentName && (
                    <span>
                      <strong className="text-muted">Department:</strong>{' '}
                      {reviewPayload.facultyMeta.departmentName}
                    </span>
                  )}
                  {reviewPayload.facultyMeta.qualification && (
                    <span>
                      <strong className="text-muted">Qualification:</strong>{' '}
                      {reviewPayload.facultyMeta.qualification}
                    </span>
                  )}
                  {reviewPayload.facultyMeta.experience && (
                    <span>
                      <strong className="text-muted">Experience:</strong>{' '}
                      {reviewPayload.facultyMeta.experience}
                    </span>
                  )}
                </div>
                {reviewPayload.facultyMeta.teachingAssignments.length > 0 && (
                  <div className="space-y-1.5 pt-1">
                    {reviewPayload.facultyMeta.teachingAssignments.map((assignment) => {
                      const batchMeta = orgBatches.find((b) => b.batchId === assignment.batchId)
                      return (
                        <div
                          key={assignment.batchId}
                          className="flex flex-wrap items-center justify-between gap-2 rounded border border-border bg-card px-3 py-1.5 text-xs"
                        >
                          <span className="font-semibold text-foreground-strong">
                            {batchMeta?.batchName || assignment.batchId}
                          </span>
                          <span className="text-primary-dark">{assignment.schedule}</span>
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>
            )}

            <div className="rounded-lg border border-border bg-surface p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-primary">
                Assigned Module Access ({reviewPayload.role.modules.length})
              </p>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {reviewPayload.role.modules.map((mod) => {
                  const modMeta = ceiling.items.find((item) => item.code === mod.module)
                  const modName = modMeta?.display_name || mod.module
                  const lvlName =
                    modMeta?.levels?.find((l) => l.code === mod.level)?.display_name || mod.level
                  return (
                    <span
                      key={`${mod.module}-${mod.level}`}
                      className="rounded-full border border-primary/25 bg-card px-3 py-1 text-sm font-medium text-foreground-strong"
                    >
                      {modName}: {lvlName}
                    </span>
                  )
                })}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-3 border-t border-border pt-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => setReviewPayload(null)}
                disabled={isSubmitting}
              >
                Back to edit
              </Button>
              <Button
                type="button"
                onClick={handleConfirmCreate}
                loading={isSubmitting}
              >
                <CheckCircle2 size={16} className="mr-1.5" />
                Verify &amp; create
              </Button>
            </div>
          </div>
        )}
      </Dialog>
    </form>
  )
}