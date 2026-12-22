import { useCallback, useEffect, useState } from 'react'
import { ChevronDown, ChevronUp, ShieldPlus } from 'lucide-react'

import { AppLayout } from '@/layouts/AppLayout'
import { useAuth } from '@/contexts/useAuth'
import { extraAdminService } from '@/services/extra-admin.service'
import {
  batchAccessService,
  type BatchAccessEntry,
  type FacultyTeachingProfile,
} from '@/services/batch-access.service'
import { batchService } from '@/services/batch.service'
import { departmentService, type Department } from '@/services/department.service'
import { roleService } from '@/services/role.service'
import { userService } from '@/services/user.service'
import { getErrorMessage, getFieldErrors } from '@/lib/axios'
import { getApiState, type ApiStateKind } from '@/lib/api-state'
import { Alert } from '@/components/ui/Alert'
import { AsyncState } from '@/components/ui/AsyncState'
import { Button } from '@/components/ui/Button'
import { CeilingNotice } from '@/components/ui/CeilingNotice'
import { RIGHTS } from '@/lib/rights'
import { ExtraAdminForm } from '@/components/extra-admin/ExtraAdminForm'
import { FacultyTeachingRoster } from '@/components/extra-admin/FacultyTeachingRoster'

import type {
  OrganizationCeiling,
  OrganizationListItem,
  CreateExtraAdminRoleRequest,
  CreateExtraAdminUserRequest,
  CreateExtraAdminUserResponse,
  ExtraAdminType,
  RoleModuleIn,
  StaffFacultyMeta,
} from '@/types/extra-admin'
import type { Role } from '@/types/roles'
import type { UserSummary } from '@/types/user'

type FormValues = {
  role: CreateExtraAdminRoleRequest
  user: Omit<CreateExtraAdminUserRequest, 'role_id'>
  adminType: ExtraAdminType
  facultyMeta: StaffFacultyMeta
}

type PendingUserCreation = {
  roleId: string
  roleDisplayName: string
  organizationId: string | null
  isPlatformAdmin: boolean
  user: Omit<CreateExtraAdminUserRequest, 'role_id'>
  modules: RoleModuleIn[]
  facultyMeta: StaffFacultyMeta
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
  const [showRoleProvisionForm, setShowRoleProvisionForm] = useState(false)

  const [orgUsers, setOrgUsers] = useState<UserSummary[]>([])
  const [orgRoles, setOrgRoles] = useState<Role[]>([])
  const [orgDepartments, setOrgDepartments] = useState<Department[]>([])
  const [liveBatchIds, setLiveBatchIds] = useState<Set<string>>(() => new Set())
  const [orgBatches, setOrgBatches] = useState<BatchAccessEntry[]>([])
  const [facultyProfiles, setFacultyProfiles] = useState<FacultyTeachingProfile[]>([])
  const [workspaceTick, setWorkspaceTick] = useState(0)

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
    : user?.organization?.id ?? 'heftin-academy-test-org'

  const activeOrganizationName = isHeftinAdmin
    ? organizations.find((o) => o.id === selectedOrganizationId)?.name || 'Selected organization'
    : user?.organization?.display_name ||
      user?.organization?.name ||
      'Heftin Academy Test Organization'

  const reloadOrgTeachingContext = useCallback(async () => {
    if (!activeOrganizationId) {
      setOrgUsers([])
      setOrgRoles([])
      setOrgDepartments([])
      setLiveBatchIds(new Set())
      setOrgBatches([])
      setFacultyProfiles([])
      return
    }

    const orgParam = isHeftinAdmin ? activeOrganizationId : undefined
    const [batchesRes, deptsRes, usersRes, rolesRes] = await Promise.allSettled([
      batchService.getBatches(undefined, orgParam),
      departmentService.getDepartments(undefined, orgParam),
      userService.listUsers(undefined, orgParam),
      roleService.getRoles(orgParam),
    ])

    const liveBatches = batchesRes.status === 'fulfilled' ? batchesRes.value : []
    const liveDepts = deptsRes.status === 'fulfilled' ? deptsRes.value : []
    const loadedUsers = usersRes.status === 'fulfilled' ? usersRes.value : []
    const loadedRoles = rolesRes.status === 'fulfilled' ? rolesRes.value : []

    if (liveBatches.length > 0) {
      batchAccessService.syncWithLiveBatches(liveBatches, liveDepts, {
        id: activeOrganizationId,
        name: activeOrganizationName,
      })
    }

    setOrgUsers(loadedUsers)
    setOrgRoles(loadedRoles)
    setOrgDepartments(liveDepts)
    setLiveBatchIds(new Set(liveBatches.map((b) => b.id)))
    setOrgBatches(batchAccessService.listAll(activeOrganizationId))
    setFacultyProfiles(batchAccessService.getFacultyProfiles(activeOrganizationId))
  }, [activeOrganizationId, activeOrganizationName, isHeftinAdmin])

  useEffect(() => {
    void reloadOrgTeachingContext()
  }, [reloadOrgTeachingContext, workspaceTick])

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

  function persistFacultyTeachingMeta(
    createdUser: CreateExtraAdminUserResponse,
    meta: {
      roleDisplayName: string
      modules: RoleModuleIn[]
      facultyMeta: StaffFacultyMeta
    },
  ) {
    if (!activeOrganizationId) return
    const subjectModules = meta.modules
      .filter((m) => ['physics', 'chemistry', 'mathematics', 'biology'].includes(m.module))
      .map((m) => m.module.charAt(0).toUpperCase() + m.module.slice(1))

    const teachingSchedules: Record<string, string> = {}
    for (const item of meta.facultyMeta.teachingAssignments) {
      if (item.schedule.trim()) {
        teachingSchedules[item.batchId] = item.schedule.trim()
      }
    }

    batchAccessService.saveFacultyProfile({
      orgId: activeOrganizationId,
      userId: createdUser.id,
      email: createdUser.email,
      displayName: createdUser.display_name,
      employeeId: createdUser.employee_id,
      designation: meta.roleDisplayName,
      departmentName: meta.facultyMeta.departmentName,
      qualification: meta.facultyMeta.qualification,
      experience: meta.facultyMeta.experience,
      subjects: subjectModules,
      teachingSchedules,
      updatedAt: new Date().toISOString(),
    })

    if (meta.facultyMeta.teachingAssignments.length > 0) {
      batchAccessService.setFacultyTeachingAssignments({
        orgId: activeOrganizationId,
        faculty: {
          id: createdUser.id,
          email: createdUser.email,
          fullName: createdUser.display_name,
          roleLabel: meta.roleDisplayName,
          subjects: subjectModules,
        },
        assignments: meta.facultyMeta.teachingAssignments,
      })
    }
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
        persistFacultyTeachingMeta(response, {
          roleDisplayName: pendingRetry.roleDisplayName,
          modules: pendingRetry.modules,
          facultyMeta: pendingRetry.facultyMeta,
        })
        setNotice('Staff profile, role, and teaching schedule created successfully.')
        setPendingRetry(null)
        setFormResetKey((k) => k + 1)
        setWorkspaceTick((t) => t + 1)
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

      const liveBatchScopes = values.facultyMeta.teachingAssignments
        .filter((a) => liveBatchIds.has(a.batchId))
        .map((a) => ({ type: 'batch', id: a.batchId }))

      const rolePayload: CreateExtraAdminRoleRequest = {
        ...values.role,
        audience: 'staff',
        modules: validModules,
        scopes: liveBatchScopes,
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
        roleDisplayName: values.role.display_name,
        organizationId: isHeftinAdmin
          ? activeOrganizationId
          : null,
        isPlatformAdmin: isHeftinAdmin,
        user: values.user,
        modules: validModules,
        facultyMeta: values.facultyMeta,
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

        persistFacultyTeachingMeta(userResponse, {
          roleDisplayName: retryDetails.roleDisplayName,
          modules: retryDetails.modules,
          facultyMeta: retryDetails.facultyMeta,
        })

        setNotice(
          `${values.adminType.replace('_', ' ')} provisioned with faculty profile & teaching schedule.`,
        )
        setFormResetKey((k) => k + 1)
        setShowRoleProvisionForm(false)
        setWorkspaceTick((t) => t + 1)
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

      persistFacultyTeachingMeta(response, {
        roleDisplayName: pendingRetry.roleDisplayName,
        modules: pendingRetry.modules,
        facultyMeta: pendingRetry.facultyMeta,
      })

      setNotice('Staff profile, role, and teaching schedule created successfully.')
      setPendingRetry(null)
      setFormResetKey((k) => k + 1)
      setWorkspaceTick((t) => t + 1)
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
      {apiState === 'forbidden' ? <AsyncState state="forbidden" /> : <div className="mx-auto w-full max-w-5xl space-y-6">
        <header className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-primary">
              Organization administration
            </p>

            <h1 className="mt-1.5 text-2xl font-semibold text-foreground-strong">
              Provision Staff &amp; Faculty Schedules
            </h1>

            <p className="mt-1.5 text-sm text-muted">
              Create staff roles with faculty profiles, batches/cohorts taught, and teaching schedules scoped to{' '}
              <span className="font-medium text-foreground-strong">{activeOrganizationName}</span>.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {activeOrganizationId && (
              <span className="rounded-full border border-primary/25 bg-primary-soft/30 px-3 py-1 text-xs font-semibold text-primary-dark">
                Organization: {activeOrganizationName}
              </span>
            )}
            {ceiling && ceiling.items.length > 0 && canCreateExtraAdmin && (
              <Button
                type="button"
                variant={showRoleProvisionForm || pendingRetry ? 'outline' : 'primary'}
                size="sm"
                onClick={() => setShowRoleProvisionForm((prev) => !prev)}
              >
                <ShieldPlus size={14} className="mr-1.5" />
                Provision Staff Role &amp; User
                {showRoleProvisionForm || pendingRetry ? (
                  <ChevronUp size={14} className="ml-1.5" />
                ) : (
                  <ChevronDown size={14} className="ml-1.5" />
                )}
              </Button>
            )}
          </div>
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

        {ceiling &&
          ceiling.items.length > 0 &&
          canCreateExtraAdmin &&
          (showRoleProvisionForm || Boolean(pendingRetry)) && (
            <section className="rounded-card border border-border bg-surface-elevated p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
                <div>
                  <h2 className="text-base font-semibold text-foreground-strong">
                    Create custom staff role &amp; user
                  </h2>
                  <p className="text-xs text-muted">
                    Define a new staff role with module access options, user account, faculty profile, and teaching schedule.
                  </p>
                </div>
                {!pendingRetry && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setShowRoleProvisionForm(false)}
                  >
                    Hide form
                  </Button>
                )}
              </div>
              <ExtraAdminForm
                key={`${activeOrganizationId}-${formResetKey}`}
                ceiling={ceiling}
                orgName={activeOrganizationName}
                orgBatches={orgBatches}
                departments={orgDepartments}
                onSubmit={handleSubmit}
                isSubmitting={isSubmitting}
                pendingRetry={Boolean(pendingRetry)}
                fieldErrors={fieldErrors}
              />
            </section>
          )}

        {activeOrganizationId && (isOrgAdmin || canCreateExtraAdmin) && (
          <FacultyTeachingRoster
            orgId={activeOrganizationId}
            orgName={activeOrganizationName}
            isHeftinAdmin={isHeftinAdmin}
            canCreateUser={isOrgAdmin ? hasRight(RIGHTS.USERS_CREATE) || isOrgAdmin : canCreatePlatformUser}
            canAssignRole={isOrgAdmin ? hasRight(RIGHTS.ROLES_ASSIGN) || isOrgAdmin : canCreatePlatformUser}
            users={orgUsers}
            roles={orgRoles}
            departments={orgDepartments}
            orgBatches={orgBatches}
            profiles={facultyProfiles}
            onUpdated={() => setWorkspaceTick((t) => t + 1)}
          />
        )}
      </div>}
    </AppLayout>
  )
}
