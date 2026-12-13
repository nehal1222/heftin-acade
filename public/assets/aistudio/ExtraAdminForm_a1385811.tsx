import { useState, type FormEvent } from 'react'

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
import { FormField } from '@/components/ui/FormField'
import { Alert } from '@/components/ui/Alert'
import { slugifyRoleName, isReservedRoleName } from '@/lib/role-name'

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

const ADMIN_TYPES: {
  value: ExtraAdminType
  label: string
}[] = [
  { value: 'exam_admin', label: 'Exam Admin' },
  { value: 'evaluation_admin', label: 'Evaluation Admin' },
  { value: 'user_admin', label: 'User Admin' },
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
    useState<ExtraAdminType>('user_admin')
  const [roleDisplayName, setRoleDisplayName] = useState('User Admin')

  const [selectedModules, setSelectedModules] =
    useState<RoleModuleIn[]>([])

  const [formError, setFormError] = useState('')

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

    const technicalRoleName = slugifyRoleName(roleDisplayName)
    if (isReservedRoleName(technicalRoleName)) {
      setFormError('This role name is reserved.')
      return
    }

    // Only active subject and capability modules are allowed.
    const allowedModules = ceiling.items.filter(
      (module) =>
        module.is_active &&
        (module.kind === 'subject' ||
          module.kind === 'capability'),
    )

    // Validate selected rights against staff levels.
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

    // A role can select only one level from each module.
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
        'Please select at least one valid staff access level from the organization ceiling.',
      )
      return
    }

    const roleLabel =
      ADMIN_TYPES.find((item) => item.value === adminType)?.label ??
      adminType

    const role: CreateExtraAdminRoleRequest = {
      name: technicalRoleName,
      display_name: roleDisplayName.trim() || roleLabel,
      description: `Extra ${roleLabel} role`,
      audience: 'staff',
      modules: uniqueModules,
      scopes: [],
    }

    const user: Omit<CreateExtraAdminUserRequest, 'role_id'> = {
      display_name: fullName.trim(),
      email: email.trim(),
      mobile: mobile.trim() || null,
      password,
    }

    onSubmit({
      role,
      user,
      adminType,
    })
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

        <div className="space-y-2 sm:col-span-2">
          <label
            htmlFor="extra-admin-mobile"
            className="text-sm font-medium"
          >
            Mobile number (optional)
          </label>

          <Input
            id="extra-admin-mobile"
            name="mobile"
            type="tel"
            autoComplete="tel"
            value={mobile}
            onChange={(event) => setMobile(event.target.value)}
            disabled={isSubmitting}
            className="w-full rounded-control border border-border bg-surface px-3 py-2 text-foreground"
            placeholder="Enter mobile number"
          />
        </div>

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
          Admin type
        </legend>

        {ADMIN_TYPES.map((type) => (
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
        {isSubmitting ? 'Creating admin…' : 'Create extra admin'}
      </Button>
    </form>
  )
}
