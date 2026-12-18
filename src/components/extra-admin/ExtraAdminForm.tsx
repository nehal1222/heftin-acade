import { useState, type FormEvent } from 'react'
import { CheckCircle2 } from 'lucide-react'

import type {
  CreateExtraAdminRoleRequest,
  CreateExtraAdminUserRequest,
  ExtraAdminType,
  OrganizationCeiling,
  RoleModuleIn,
} from '@/types/extra-admin'

import { ExtraAdminRightsSelector } from '@/components/extra-admin/ExtraAdminRightsSelector'
import { Input } from '@/components/ui/Input'
import { Button } from '@/components/ui/Button'
import { Dialog } from '@/components/ui/Dialog'
import { FormField } from '@/components/ui/FormField'
import { Alert } from '@/components/ui/Alert'
import { slugifyRoleName, isReservedRoleName } from '@/lib/role-name'
import {
  isValidIndianMobile,
  MOBILE_FORMAT_ERROR,
  MOBILE_FORMAT_HINT,
  normalizeIndianMobile,
} from '@/lib/mobile'

type ExtraAdminFormProps = {
  ceiling: OrganizationCeiling
  onSubmit: (values: {
    role: CreateExtraAdminRoleRequest
    user: Omit<CreateExtraAdminUserRequest, 'role_id'>
    adminType: ExtraAdminType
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
  onSubmit,
  isSubmitting = false,
  pendingRetry = false,
  fieldErrors = {},
}: ExtraAdminFormProps) {
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [mobile, setMobile] = useState('')
  const [password, setPassword] = useState('')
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
  } | null>(null)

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

    const role: CreateExtraAdminRoleRequest = {
      name: technicalRoleName,
      display_name: roleDisplayName.trim() || roleLabel,
      description: `${roleLabel} custom staff role`,
      audience: 'staff',
      modules: uniqueModules,
      scopes: [],
    }

    const user: Omit<CreateExtraAdminUserRequest, 'role_id'> = {
      display_name: fullName.trim(),
      email: email.trim(),
      mobile: normalizeIndianMobile(mobile),
      password,
    }

    setReviewPayload({
      role,
      user,
      adminType,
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
        <FormField label="Role name" htmlFor="extra-admin-role-name" error={fieldErrors.name} className="sm:col-span-2">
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
          className="sm:col-span-2"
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

      {!pendingRetry && <fieldset disabled={isSubmitting} className="space-y-3">
        <legend className="mb-3 text-sm font-medium">
          Staff role template
        </legend>

        {STAFF_ROLE_TEMPLATES.map((type) => (
          <label
            key={type.value}
            className="flex items-center gap-3 text-sm"
          >
            <input
              type="radio"
              name="admin_type"
              value={type.value}
              checked={adminType === type.value}
              onChange={() => {
                setAdminType(type.value)
                setRoleDisplayName(type.label)
              }}
              className="size-4 accent-primary"
            />

            {type.label}
          </label>
        ))}
      </fieldset>}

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
                  <div>
                    <p className="text-xs font-medium text-muted">Temporary password</p>
                    <p className="mt-0.5 font-mono text-sm text-foreground">
                      {'•'.repeat(Math.min(12, reviewPayload.user.password.length || 8))}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="rounded-lg border border-border bg-surface p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-primary">
                Assigned Module Access ({reviewPayload.role.modules.length})
              </p>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {reviewPayload.role.modules.map((mod) => (
                  <span
                    key={`${mod.module}-${mod.level}`}
                    className="rounded-full border border-primary/25 bg-card px-3 py-1 text-sm font-medium text-foreground-strong"
                  >
                    {mod.module}: {mod.level}
                  </span>
                ))}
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