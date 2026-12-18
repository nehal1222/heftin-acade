import { useEffect, useState } from 'react'

import { AppLayout } from '@/layouts/AppLayout'
import { useAuth } from '@/contexts/useAuth'
import { extraAdminService } from '@/services/extra-admin.service'
import { getErrorMessage, getFieldErrors } from '@/lib/axios'
import { getApiState, type ApiStateKind } from '@/lib/api-state'
import { Alert } from '@/components/ui/Alert'
import { AsyncState } from '@/components/ui/AsyncState'
import { Button } from '@/components/ui/Button'
import { CeilingNotice } from '@/components/ui/CeilingNotice'
import { RIGHTS } from '@/lib/rights'
import { ExtraAdminForm } from '@/components/extra-admin/ExtraAdminForm'

import type {
  OrganizationCeiling,
  OrganizationListItem,
  CreateExtraAdminRoleRequest,
  CreateExtraAdminUserRequest,
  CreateExtraAdminUserResponse,
  ExtraAdminType,
  RoleModuleIn,
} from '@/types/extra-admin'

type FormValues = {
  role: CreateExtraAdminRoleRequest
  user: Omit<CreateExtraAdminUserRequest, 'role_id'>
  adminType: ExtraAdminType
}

type PendingUserCreation = {
  roleId: string
  organizationId: string | null
  isPlatformAdmin: boolean
  user: Omit<CreateExtraAdminUserRequest, 'role_id'>
}

export function ExtraAdminPage() {
  const { user, hasRight } = useAuth()

  // Platform admin takes priority over OrganizationAdmin.
  const isHeftinAdmin = user?.access.heftin_admin === true

  const isOrgAdmin =
    !isHeftinAdmin &&
    (user?.access.org_admin === true ||
      false)

  const [organizations, setOrganizations] = useState<
    OrganizationListItem[]
  >([])

  const [selectedOrganizationId, setSelectedOrganizationId] =
    useState('')

  const [ceiling, setCeiling] =
    useState<OrganizationCeiling | null>(null)

  const [isLoadingOrganizations, setIsLoadingOrganizations] =
    useState(false)
  const [isLoadingCeiling, setIsLoadingCeiling] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const [error, setError] = useState('')
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [notice, setNotice] = useState('')
  const [formResetKey, setFormResetKey] = useState(0)
  const [apiState, setApiState] = useState<ApiStateKind>('empty')
  const [pendingRetry, setPendingRetry] =
    useState<PendingUserCreation | null>(null)

  const canViewOrganizations = hasRight(RIGHTS.PLATFORM_ORGS_VIEW)

  // Tenant role-creation rights.
  const canCreateTenantRole =
    hasRight(RIGHTS.ROLES_VIEW) &&
    hasRight(RIGHTS.ROLES_CREATE) &&
    hasRight(RIGHTS.ROLES_EDIT)

  // Tenant user-creation rights.
  const canCreateTenantUser =
    hasRight(RIGHTS.USERS_CREATE) &&
    hasRight(RIGHTS.ROLES_ASSIGN)

  // Platform role-creation rights.
  const canCreatePlatformRole = hasRight(RIGHTS.PLATFORM_ROLES_EDIT)

  // Platform user-creation rights.
  const canCreatePlatformUser =
    hasRight(RIGHTS.PLATFORM_USERS_EDIT) &&
    hasRight(RIGHTS.PLATFORM_ROLES_ASSIGN)

  const canCreateExtraAdmin = isOrgAdmin
    ? canCreateTenantRole && canCreateTenantUser
    : isHeftinAdmin
      ? canViewOrganizations &&
        canCreatePlatformRole &&
        canCreatePlatformUser
      : false

  const activeOrganizationId = isHeftinAdmin
    ? selectedOrganizationId
    : user?.organization?.id ?? ''

  // Load organizations for a platform admin.
  useEffect(() => {
    let cancelled = false

    async function loadOrganizations() {
      if (!isHeftinAdmin) return

      setIsLoadingOrganizations(true)
      setOrganizations([])
      setSelectedOrganizationId('')

      if (!canViewOrganizations) {
        setError('You do not have the right to view organizations.')
        setIsLoadingOrganizations(false)
        return
      }

      try {
        const response = await extraAdminService.getOrganizations()

        if (!cancelled) {
          setOrganizations(response.items)
          setError('')
          setApiState('empty')
        }
      } catch (err) {
        if (!cancelled) {
          const state = getApiState(err)
          setApiState(state)
          if (state !== 'forbidden') setError(getErrorMessage(err, 'Unable to load organizations.'))
        }
      } finally {
        if (!cancelled) {
          setIsLoadingOrganizations(false)
        }
      }
    }

    void loadOrganizations()

    return () => {
      cancelled = true
    }
  }, [isHeftinAdmin, canViewOrganizations])

  // Load and normalize the correct ceiling for the selected admin type.
  useEffect(() => {
    let cancelled = false

    async function loadCeiling() {
      setIsLoadingCeiling(false)
      setCeiling(null)
      setError('')
      setNotice('')

      if (!isHeftinAdmin && !isOrgAdmin) {
        setError(
          'Your account is not authorized to create extra admins.',
        )
        return
      }

      if (!canCreateExtraAdmin) {
        setError('You do not have all the required rights.')
        return
      }

      if (isHeftinAdmin && !activeOrganizationId) {
        return
      }

      setIsLoadingCeiling(true)

      try {
        let normalizedCeiling: OrganizationCeiling

        if (isHeftinAdmin) {
          const response =
            await extraAdminService.getPlatformCeiling(
              activeOrganizationId,
            )

          // Platform endpoint returns subjects and capabilities.
          // Convert them into the common OrganizationCeiling format.
          const items = [
            ...response.subjects,
            ...response.capabilities,
          ]

          normalizedCeiling = {
            total: items.length,
            items,
          }
        } else {
          // Tenant endpoint already returns { total, items }.
          normalizedCeiling =
            await extraAdminService.getTenantCeiling()
        }

        if (!cancelled) {
          setCeiling(normalizedCeiling)
        }
      } catch (err) {
        if (!cancelled) {
          const state = getApiState(err)
          setApiState(state)
          if (state !== 'forbidden') setError(getErrorMessage(err, 'Unable to load organization ceiling.'))
        }
      } finally {
        if (!cancelled) {
          setIsLoadingCeiling(false)
        }
      }
    }

    void loadCeiling()

    return () => {
      cancelled = true
    }
  }, [
    isHeftinAdmin,
    isOrgAdmin,
    activeOrganizationId,
    canCreateExtraAdmin,
  ])

  // Validate every selected module against the current ceiling.
  function validateRoleModules(
    selectedModules: RoleModuleIn[],
  ): RoleModuleIn[] {
    if (!ceiling) {
      throw new Error('Organization ceiling is unavailable.')
    }

    const allowedModules = ceiling.items.filter(
      (module) =>
        module.is_active &&
        (module.kind === 'subject' ||
          module.kind === 'capability'),
    )

    const validModules: RoleModuleIn[] = selectedModules.flatMap(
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

    const uniqueModules = validModules.filter(
      (item, index, items) =>
        items.findIndex(
          (other) => other.module === item.module,
        ) === index,
    )

    if (
      uniqueModules.length === 0 ||
      uniqueModules.length !== selectedModules.length
    ) {
      throw new Error(
        'Invalid access selection. Only available staff levels from the organization ceiling can be assigned.',
      )
    }

    return uniqueModules
  }

  // Create a user with the already-created role ID.
  async function createUserWithRole(
    roleId: string,
    userPayload: Omit<CreateExtraAdminUserRequest, 'role_id'>,
    organizationId: string | null,
    isPlatformAdmin: boolean,
  ): Promise<CreateExtraAdminUserResponse> {
    const payload: CreateExtraAdminUserRequest = {
      ...userPayload,
      role_id: roleId,
    }

    if (isPlatformAdmin) {
      if (!organizationId) {
        throw new Error('Please select an organization.')
      }

      return extraAdminService.createPlatformUser(
        organizationId,
        payload,
      )
    }

    return extraAdminService.createTenantUser(payload)
  }

  // Create role first, then create user with role_id.
  async function handleSubmit(values: FormValues) {
    if (!ceiling || (isHeftinAdmin && !activeOrganizationId)) {
      setError('Please select an organization and load its ceiling.')
      return
    }

    if (!canCreateExtraAdmin) {
      setError('You do not have the required rights.')
      return
    }

    setIsSubmitting(true)
    setError('')
    setFieldErrors({})
    setNotice('')
    if (pendingRetry) {
      try {
        const response = await createUserWithRole(
          pendingRetry.roleId,
          values.user,
          pendingRetry.organizationId,
          pendingRetry.isPlatformAdmin,
        )
        if (!response.id) throw new Error('User creation did not return a user ID.')
        setNotice('Extra admin user created successfully.')
        setPendingRetry(null)
        setFormResetKey((k) => k + 1)
      } catch (err) {
        setError(`User creation retry failed. ${getErrorMessage(err, 'Please correct the user details and try again.')}`)
      } finally {
        setIsSubmitting(false)
      }
      return
    }

    try {
      const validModules = validateRoleModules(
        values.role.modules,
      )

      const rolePayload: CreateExtraAdminRoleRequest = {
        ...values.role,
        audience: 'staff',
        modules: validModules,
        scopes: [],
      }

      // Step 1: Create the role.
      const roleResponse = isHeftinAdmin
        ? await extraAdminService.createPlatformRole(
            activeOrganizationId,
            rolePayload,
          )
        : await extraAdminService.createTenantRole(rolePayload)

      if (!roleResponse.id) {
        throw new Error('Role creation did not return a role ID.')
      }

      const retryDetails: PendingUserCreation = {
        roleId: roleResponse.id,
        organizationId: isHeftinAdmin
          ? activeOrganizationId
          : null,
        isPlatformAdmin: isHeftinAdmin,
        user: values.user,
      }

      // Step 2: Create the user with role_id.
      try {
        const userResponse = await createUserWithRole(
          retryDetails.roleId,
          retryDetails.user,
          retryDetails.organizationId,
          retryDetails.isPlatformAdmin,
        )

        if (!userResponse.id) {
          throw new Error('User creation did not return a user ID.')
        }

        setNotice(
          `${values.adminType.replace('_', ' ')} created successfully.`,
        )
        setFormResetKey((k) => k + 1)
      } catch (userError) {
        // Keep the role ID so retry does not create another role.
        setPendingRetry(retryDetails)
        setFieldErrors(getFieldErrors(userError))

        setError(
          `The role was created successfully, but user creation failed. Role ID: ${roleResponse.id}. You can retry without creating another role. ${getErrorMessage(userError, 'Please try again.')}`,
        )
      }
    } catch (err) {
      setFieldErrors(getFieldErrors(err))
      setError(
        getErrorMessage(err, 'Unable to create the custom staff role.'),
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  // Retry only user creation. Never create another role here.
  async function handleRetryUserCreation() {
    if (!pendingRetry) return

    setIsSubmitting(true)
    setError('')
    setFieldErrors({})
    setNotice('')

    try {
      const response = await createUserWithRole(
        pendingRetry.roleId,
        pendingRetry.user,
        pendingRetry.organizationId,
        pendingRetry.isPlatformAdmin,
      )

      if (!response.id) {
        throw new Error('User creation did not return a user ID.')
      }

      setNotice('Extra admin user created successfully.')
      setPendingRetry(null)
      setFormResetKey((k) => k + 1)
    } catch (err) {
      setFieldErrors(getFieldErrors(err))
      setError(
        `User creation retry failed. The existing role ID is ${pendingRetry.roleId}. You can try again without creating another role. ${getErrorMessage(err, 'Please try again.')}`,
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <AppLayout>
      {apiState === 'forbidden' ? <AsyncState state="forbidden" /> : <div className="mx-auto w-full max-w-4xl space-y-6">
        <header>
          <p className="text-sm font-semibold text-primary">
            Organization administration
          </p>

          <h1 className="mt-2 text-2xl font-semibold text-foreground-strong">
            Provision custom staff role
          </h1>

          <p className="mt-2 text-sm text-muted">
            Create an Exam Admin, Evaluation Admin, or User Admin with
            staff rights limited to your organization's ceiling.
          </p>
        </header>

        {/* Organization selector for platform admins only. */}
        {isHeftinAdmin && (
          <div className="space-y-2">
            <label
              htmlFor="extra-admin-organization"
              className="text-sm font-medium"
            >
              Select organization
            </label>

            <select
              id="extra-admin-organization"
              value={selectedOrganizationId}
              onChange={(event) => {
                setSelectedOrganizationId(event.target.value)
                setPendingRetry(null)
                setError('')
                setNotice('')
              }}
              disabled={isLoadingOrganizations || isSubmitting}
              className="w-full rounded-control border border-border bg-surface px-3 py-2 text-foreground"
            >
              <option value="">Select an organization</option>

              {organizations.map((organization) => (
                <option
                  key={organization.id}
                  value={organization.id}
                >
                  {organization.name}
                </option>
              ))}
            </select>
          </div>
        )}

        {isLoadingOrganizations && (
          <p role="status" className="text-sm text-muted">
            Loading organizations...
          </p>
        )}

        {isLoadingCeiling && (
          <p role="status" className="text-sm text-muted">
            Loading organization ceiling...
          </p>
        )}

        {error && <Alert variant="error">{error}</Alert>}

        {notice && <Alert variant="success">{notice}</Alert>}

        {!canCreateExtraAdmin && !error && (
          <AsyncState
            state="forbidden"
            title="Extra admin creation unavailable"
            description="Your account does not have all the rights required to create a custom staff role and user."
          />
        )}

        {ceiling && ceiling.items.length === 0 && canCreateExtraAdmin && (
          <CeilingNotice
            ceilingModules={ceiling.items}
            screenTitle="Custom Staff Provisioning"
          />
        )}

        {pendingRetry && (
          <section className="space-y-3 rounded-control border border-border bg-surface p-4">
            <p className="text-sm text-foreground">
              The role has already been created. Retry user creation
              using the existing role ID:
            </p>

            <p className="break-all font-mono text-sm text-muted">
              {pendingRetry.roleId}
            </p>

            <Button
              type="button"
              onClick={() => void handleRetryUserCreation()}
              disabled={isSubmitting}
            >
              {isSubmitting ? 'Retrying...' : 'Retry user creation'}
            </Button>
          </section>
        )}

        {ceiling && ceiling.items.length > 0 && canCreateExtraAdmin && (
          <section className="rounded-card border border-border bg-surface-elevated p-6">
            <ExtraAdminForm
              key={`${activeOrganizationId}-${formResetKey}`}
              ceiling={ceiling}
              onSubmit={handleSubmit}
              isSubmitting={isSubmitting}
              pendingRetry={Boolean(pendingRetry)}
              fieldErrors={fieldErrors}
            />
          </section>
        )}
      </div>}
    </AppLayout>
  )
}
