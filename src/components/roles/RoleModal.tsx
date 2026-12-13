
import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Search, Lock } from 'lucide-react'
import { Alert } from '@/components/ui/Alert'
import { ScopePicker, type ScopeMode } from '@/components/roles/ScopePicker'
import { Button } from '@/components/ui/Button'
import { Checkbox } from '@/components/ui/Checkbox'
import { Dialog } from '@/components/ui/Dialog'
import { Input } from '@/components/ui/Input'
import { getErrorMessage, getFieldErrors } from '@/lib/axios'
import { useAuth } from '@/contexts/useAuth'
import { isReservedRoleName } from '@/lib/role-name'
import { buildRoleModulesPayload } from '@/lib/role-payload'
import { customModuleService } from '@/services/custom-module.service'
import { roleService } from '@/services/role.service'
import type { CustomModule } from '@/types/custom-modules'
import type {
  CeilingModule,
  Role,
  RoleAudience,
  RoleModule,
  RoleScope,
} from '@/types/roles'

type RoleModalProps = {
  open: boolean
  onClose: () => void
  onSaved: (role: Role) => void
  role?: Role | null
  ceilingRights: CeilingModule[]
  orgId?: string
  readOnlyScopes?: boolean
}

const ROLE_NAME_PATTERN = /^[a-z][a-z0-9_]*$/

export function RoleModal({
  open,
  onClose,
  onSaved,
  role,
  ceilingRights,
  orgId,
  readOnlyScopes = false,
}: RoleModalProps) {
  const { access, rightsSet } = useAuth()
  const [name, setName] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [description, setDescription] = useState('')
  const [audience, setAudience] = useState<RoleAudience>('staff')
  const [selectedLevels, setSelectedLevels] = useState<Record<string, string>>(
    {},
  )
  const [availableCustomModules, setAvailableCustomModules] = useState<
    CustomModule[]
  >([])
  const [selectedCustomModules, setSelectedCustomModules] = useState<
    Record<string, string>
  >({})
  const [selectedScopes, setSelectedScopes] = useState<RoleScope[]>([])
  const [scopeMode, setScopeMode] = useState<ScopeMode>('organization')
  const [searchQuery, setSearchQuery] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [isSubmitting, setIsSubmitting] = useState(false)

  const isEdit = Boolean(role)

  const availableModules = useMemo(
    () => ceilingRights.filter((module) => module.is_active),
    [ceilingRights],
  )

  // Only show levels that match the selected role audience.
  // Rank determines the order of levels on the slider.
  function getAudienceLevels(module: CeilingModule) {
    return module.levels
      .filter((level) => level.audience === audience)
      .sort((a, b) => a.rank - b.rank)
  }

  const filteredModules = useMemo(() => {
    const query = searchQuery.trim().toLowerCase()

    if (!query) return availableModules

    return availableModules.filter(
      (module) =>
        module.display_name.toLowerCase().includes(query) ||
        module.code.toLowerCase().includes(query) ||
        module.kind.toLowerCase().includes(query),
    )
  }, [availableModules, searchQuery])

  const customModulesByParent = useMemo(() => {
    const map = new Map<string, CustomModule[]>()
    for (const cm of availableCustomModules) {
      if (cm.audience !== audience) continue
      const bounded = access.org_admin || access.heftin_admin ||
        cm.rights.every((r) => rightsSet.has(r.code))
      if (!bounded) continue
      const list = map.get(cm.module) ?? []
      list.push(cm)
      map.set(cm.module, list)
    }
    return map
  }, [availableCustomModules, audience, access.org_admin, access.heftin_admin, rightsSet])

  const selectedCount = availableModules.filter((module) => {
    const customId = selectedCustomModules[module.code]
    if (customId) {
      return (customModulesByParent.get(module.code) ?? []).some((cm) => cm.id === customId)
    }
    const levelCode = selectedLevels[module.code]
    return Boolean(
      levelCode &&
        getAudienceLevels(module).some((level) => level.code === levelCode),
    )
  }).length

  useEffect(() => {
    if (!open) return

    setError(null)
    setFieldErrors({})
    setSearchQuery('')

    let active = true
    if (!orgId) {
      void customModuleService.list()
        .then((items) => {
          if (active) setAvailableCustomModules(items.filter((item) => item.is_active))
        })
        .catch(() => {
          if (active) setAvailableCustomModules([])
        })
    } else {
      setAvailableCustomModules([])
    }

    if (role) {
      setName(role.name)
      setDisplayName(role.display_name)
      setDescription(role.description ?? '')
      setAudience(role.audience)

      const existingSelections: Record<string, string> = {}
      const existingCustom: Record<string, string> = {}

      role.modules.forEach((module) => {
        if (module.custom_module_id) {
          existingCustom[module.module] = module.custom_module_id
          return
        }

        const ceilingModule = ceilingRights.find(
          (item) =>
            item.code === module.module && item.is_active,
        )

        const validLevel = ceilingModule?.levels.some(
          (level) =>
            level.code === module.level &&
            level.audience === role.audience,
        )

        if (module.level && validLevel) {
          existingSelections[module.module] = module.level
        }
      })

      setSelectedLevels(existingSelections)
      setSelectedCustomModules(existingCustom)
      setSelectedScopes(role.scopes)
      setScopeMode(
        role.scopes.length > 0 ? role.scopes[0].type : 'organization',
      )
    } else {
      setName('')
      setDisplayName('')
      setDescription('')
      setAudience('staff')
      setSelectedLevels({})
      setSelectedCustomModules({})
      setSelectedScopes([])
      setScopeMode('organization')
    }

    return () => {
      active = false
    }
  }, [open, role, ceilingRights, orgId])

  function handleToggleModule(module: CeilingModule) {
    const levels = getAudienceLevels(module)
    const parentCustom = customModulesByParent.get(module.code) ?? []

    if (!module.is_active || (levels.length === 0 && parentCustom.length === 0)) {
      return
    }

    const hasExistingSelection = Boolean(
      selectedLevels[module.code] || selectedCustomModules[module.code],
    )

    if (hasExistingSelection) {
      setSelectedLevels((previous) => {
        const updated = { ...previous }
        delete updated[module.code]
        return updated
      })
      setSelectedCustomModules((previous) => {
        const updated = { ...previous }
        delete updated[module.code]
        return updated
      })
      return
    }

    if (levels.length > 0) {
      setSelectedLevels((previous) => ({
        ...previous,
        [module.code]: levels[0].code,
      }))
    } else if (parentCustom.length > 0) {
      setSelectedCustomModules((previous) => ({
        ...previous,
        [module.code]: parentCustom[0].id,
      }))
    }
  }

  function handleLevelChange(moduleCode: string, levelCode: string) {
    setSelectedLevels((previous) => ({
      ...previous,
      [moduleCode]: levelCode,
    }))
    setSelectedCustomModules((previous) => {
      if (!previous[moduleCode]) return previous
      const updated = { ...previous }
      delete updated[moduleCode]
      return updated
    })
  }

  function handleCustomModuleChange(
    module: CeilingModule,
    customModuleId: string,
  ) {
    if (!customModuleId) {
      setSelectedCustomModules((previous) => {
        const updated = { ...previous }
        delete updated[module.code]
        return updated
      })
      const levels = getAudienceLevels(module)
      if (levels.length > 0) {
        setSelectedLevels((previous) =>
          previous[module.code]
            ? previous
            : { ...previous, [module.code]: levels[0].code },
        )
      }
      return
    }

    setSelectedCustomModules((previous) => ({
      ...previous,
      [module.code]: customModuleId,
    }))
    setSelectedLevels((previous) => {
      if (!previous[module.code]) return previous
      const updated = { ...previous }
      delete updated[module.code]
      return updated
    })
  }

  function handleAudienceChange(nextAudience: RoleAudience) {
    setAudience(nextAudience)

    // Remove selections that are not valid for the new audience.
    setSelectedLevels((previous) => {
      const updated = { ...previous }

      Object.entries(updated).forEach(([moduleCode, levelCode]) => {
        const module = availableModules.find(
          (item) => item.code === moduleCode,
        )

        const isValid = module?.levels.some(
          (level) =>
            level.code === levelCode &&
            level.audience === nextAudience,
        )

        if (!isValid) {
          delete updated[moduleCode]
        }
      })

      return updated
    })

    setSelectedCustomModules((previous) => {
      const updated = { ...previous }

      Object.entries(updated).forEach(([moduleCode, customId]) => {
        const isValid = availableCustomModules.some(
          (item) =>
            item.id === customId &&
            item.module === moduleCode &&
            item.audience === nextAudience,
        )

        if (!isValid) {
          delete updated[moduleCode]
        }
      })

      return updated
    })
  }

  function handleSelectAll() {
    const selections: Record<string, string> = {}

    availableModules.forEach((module) => {
      const levels = getAudienceLevels(module)

      if (levels.length > 0) {
        selections[module.code] = levels[0].code
      }
    })

    setSelectedLevels(selections)
    setSelectedCustomModules({})
  }

  function handleClearAll() {
    setSelectedLevels({})
    setSelectedCustomModules({})
  }

  function buildModulePayload(): RoleModule[] {
    const customSelections: RoleModule[] = Object.entries(selectedCustomModules)
      .filter(([moduleCode, customId]) => {
        if (!customId) return false
        if (!orgId) {
          return (customModulesByParent.get(moduleCode) ?? []).some(
            (cm) => cm.id === customId,
          )
        }
        return true
      })
      .map(([moduleCode, customId]) => ({
        module: moduleCode,
        level: null,
        custom_module_id: customId,
      }))

    const selections = Object.entries(selectedLevels)
      .filter(([moduleCode, levelCode]) => {
        if (selectedCustomModules[moduleCode]) return false
        const module = availableModules.find(
          (item) => item.code === moduleCode,
        )

        return Boolean(
          module &&
            getAudienceLevels(module).some(
              (level) => level.code === levelCode,
            ),
        )
      })
      .map(([moduleCode, levelCode]) => ({
        module: moduleCode,
        level: levelCode,
        custom_module_id: null,
      }))

    return buildRoleModulesPayload(customSelections, selections)
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    setFieldErrors({})

    const trimmedName = name.trim()
    const trimmedDisplayName = displayName.trim()
    const trimmedDescription = description.trim()

    if (!isEdit && !ROLE_NAME_PATTERN.test(trimmedName)) {
      setFieldErrors({
        name: 'Use lowercase letters, numbers and underscores. The name must start with a letter.',
      })
      return
    }

    if (!isEdit && trimmedName.length > 50) {
      setFieldErrors({
        name: 'Role name cannot exceed 50 characters.',
      })
      return
    }

    if (!isEdit && isReservedRoleName(trimmedName)) {
      setFieldErrors({
        name: 'This role name is reserved and cannot be used.',
      })
      return
    }

    if (!trimmedDisplayName) {
      setFieldErrors({
        display_name: 'Display name is required.',
      })
      return
    }

    if (trimmedDisplayName.length > 100) {
      setFieldErrors({
        display_name: 'Display name cannot exceed 100 characters.',
      })
      return
    }

    if (!isEdit && availableModules.length === 0) {
      setError('No active organization ceiling modules are available.')
      return
    }

    const modules = buildModulePayload()

    if (!readOnlyScopes && scopeMode !== 'organization' && selectedScopes.length === 0) {
      setError(
        scopeMode === 'department'
          ? 'Select at least one department for this scope.'
          : 'Select at least one batch for this scope.',
      )
      return
    }

    if (
      !readOnlyScopes &&
      scopeMode !== 'organization' &&
      selectedScopes.some((scope) => scope.type !== scopeMode)
    ) {
      setError('The selected scope does not match the chosen scope type.')
      return
    }

    setIsSubmitting(true)

    let completedStage: 'none' | 'details' | 'modules' | 'scopes' = 'none'
    try {
      if (isEdit && role) {
        // Update only display_name and description.
        const updatedRole = await roleService.updateRole(role.id, {
          display_name: trimmedDisplayName,
          description: trimmedDescription,
        }, orgId)
        completedStage = 'details'

        // Always update modules, including when the list is empty.
        const moduleResponse = await roleService.updateRoleModules(
          role.id,
          modules,
          orgId,
        )
        completedStage = 'modules'
        const scopes = readOnlyScopes
          ? selectedScopes
          : await roleService.updateRoleScopes(role.id, selectedScopes, orgId)

        onSaved({
          ...updatedRole,
          modules: moduleResponse.items,
          scopes,
        })
      } else {
        const createdRole = await roleService.createRole({
          name: trimmedName,
          display_name: trimmedDisplayName,
          description: trimmedDescription,
          audience,
          modules,
          // Empty scopes mean organization-wide access.
          scopes: readOnlyScopes ? [] : selectedScopes,
        }, orgId)

        onSaved(createdRole)
      }

      onClose()
    } catch (err) {
      const message = getErrorMessage(err, 'Failed to save role.')
      if (isEdit && role && completedStage !== 'none') {
        const failedStage = completedStage === 'details' ? 'modules' : 'scopes'
        setError(`Saved: ${completedStage}. Failed: ${failedStage}. ${message}`)
        try {
          onSaved(await roleService.getRole(role.id, orgId))
        } catch {
          // Keep the partial-save warning visible if reload fails too.
        }
      } else {
        setError(message)
      }

      const mappedErrors = getFieldErrors(err)

      if (Object.keys(mappedErrors).length > 0) {
        setFieldErrors(mappedErrors)
      }

      const dialogElement = (
        event.currentTarget as HTMLElement
      ).closest('[role="dialog"]')

      dialogElement?.scrollTo({
        top: 0,
        behavior: 'smooth',
      })
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={isEdit ? 'Edit Role' : 'Create Role'}
      className="max-h-[92vh] max-w-2xl overflow-y-auto"
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        {error && (
          <Alert variant="error" title="Action Rejected">
            {error}
          </Alert>
        )}

        <div className="space-y-4">
          <div>
            <label
              htmlFor="role-name"
              className="block text-xs font-semibold text-foreground"
            >
              Role Name {!isEdit && <span className="text-danger">*</span>}
            </label>

            {isEdit ? (
              <div className="mt-1 flex items-center gap-2 rounded-control border border-border bg-surface px-3 py-2 text-sm text-muted">
                <Lock size={13} />
                {role?.name}
                <span className="ml-auto text-xs">Fixed</span>
              </div>
            ) : (
              <>
                <Input
                  id="role-name"
                  type="text"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="e.g. department_admin"
                  className="mt-1"
                  maxLength={50}
                  required
                />

                <p className="mt-1 text-[11px] text-muted">
                  Lowercase letters, numbers and underscores. Must start with
                  a letter.
                </p>

                {fieldErrors.name && (
                  <p className="mt-1 text-xs text-danger">
                    {fieldErrors.name}
                  </p>
                )}
              </>
            )}
          </div>

          <div>
            <label
              htmlFor="role-display-name"
              className="block text-xs font-semibold text-foreground"
            >
              Display Name <span className="text-danger">*</span>
            </label>

            <Input
              id="role-display-name"
              type="text"
              value={displayName}
              onChange={(event) => setDisplayName(event.target.value)}
              placeholder="e.g. Department Administrator"
              className="mt-1"
              maxLength={100}
              required
            />

            {fieldErrors.display_name && (
              <p className="mt-1 text-xs text-danger">
                {fieldErrors.display_name}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="role-audience"
              className="block text-xs font-semibold text-foreground"
            >
              Audience
            </label>

            {isEdit ? (
              <div className="mt-1 flex items-center gap-2 rounded-control border border-border bg-surface px-3 py-2 text-sm text-muted">
                <Lock size={13} />
                {audience}
                <span className="ml-auto text-xs">Fixed</span>
              </div>
            ) : (
              <select
                id="role-audience"
                value={audience}
                onChange={(event) =>
                  handleAudienceChange(event.target.value as RoleAudience)
                }
                className="mt-1 h-10 w-full rounded-control border border-border bg-surface px-3 text-sm text-foreground outline-none focus:border-primary"
              >
                <option value="staff">Staff</option>
                <option value="student">Student</option>
              </select>
            )}
          </div>

          <div>
            <label
              htmlFor="role-description"
              className="block text-xs font-semibold text-foreground"
            >
              Description
            </label>

            <Input
              id="role-description"
              type="text"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="Describe the role and its responsibilities"
              className="mt-1"
            />

            {fieldErrors.description && (
              <p className="mt-1 text-xs text-danger">
                {fieldErrors.description}
              </p>
            )}
          </div>
        </div>

        <div className="rounded-card border border-border/80 bg-surface-elevated p-4 shadow-xs">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="text-sm font-semibold text-foreground-strong">
                Organization Ceiling Modules
              </h3>

              <p className="mt-1 text-xs text-muted">
                Select modules and levels available in your organization's
                ceiling. {selectedCount} of {availableModules.length} selected.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleSelectAll}
                className="h-7 text-xs"
              >
                Select all
              </Button>

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleClearAll}
                className="h-7 text-xs"
              >
                Clear all
              </Button>
            </div>
          </div>

          {availableModules.length === 0 ? (
            <Alert variant="warning" className="mt-4 text-xs">
              No active modules are available in the organization ceiling.
              {isEdit
                ? ' Saving will submit an empty module assignment list.'
                : ' Roles cannot be created until the organization ceiling is configured.'}
            </Alert>
          ) : (
            <div className="mt-4 space-y-3">
              <div className="relative">
                <Search
                  size={14}
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
                />

                <Input
                  type="text"
                  placeholder="Search modules..."
                  value={searchQuery}
                  onChange={(event) => setSearchQuery(event.target.value)}
                  className="h-9 pl-8 text-xs"
                />
              </div>

              {filteredModules.length === 0 ? (
                <p className="py-5 text-center text-xs text-muted">
                  No modules match your search.
                </p>
              ) : (
                filteredModules.map((module) => {
                  const audienceLevels = getAudienceLevels(module)
                  const selectedLevel = selectedLevels[module.code]
                  const parentCustomModules =
                    customModulesByParent.get(module.code) ?? []
                  const selectedCustomId =
                    selectedCustomModules[module.code] ?? ''
                  const activeCustomModule = parentCustomModules.find(
                    (cm) => cm.id === selectedCustomId,
                  )

                  const selectedIndex = audienceLevels.findIndex(
                    (level) => level.code === selectedLevel,
                  )

                  const isSelected =
                    selectedIndex >= 0 || Boolean(selectedCustomId)
                  const hasLevels = audienceLevels.length > 0
                  const canSelect = hasLevels || parentCustomModules.length > 0

                  const unlockedLevelRights =
                    selectedIndex >= 0
                      ? Array.from(
                          new Map(
                            audienceLevels
                              .slice(0, selectedIndex + 1)
                              .flatMap((level) => level.adds)
                              .map((right) => [right.code, right]),
                          ).values(),
                        )
                      : []

                  return (
                    <div
                      key={module.code}
                      className={`rounded-control border p-3 transition-colors ${
                        isSelected
                          ? 'border-primary bg-primary-soft/20'
                          : 'border-border/70 bg-surface/50'
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <Checkbox
                          checked={isSelected}
                          disabled={!canSelect}
                          onChange={() => handleToggleModule(module)}
                          className="mt-1 shrink-0"
                        />

                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <p className="text-sm font-semibold text-foreground-strong">
                                {module.display_name}
                              </p>

                              <p className="mt-0.5 text-[11px] text-muted">
                                {module.code} · {module.kind}
                              </p>
                            </div>

                            {!canSelect && (
                              <span className="text-[11px] text-muted">
                                No {audience} levels available
                              </span>
                            )}
                          </div>

                          {module.description && (
                            <p className="mt-1 text-xs text-muted">
                              {module.description}
                            </p>
                          )}

                          {isSelected && (
                            <div className="mt-3 space-y-3">
                              {parentCustomModules.length > 0 && (
                                <div>
                                  <label
                                    htmlFor={`custom-${module.code}`}
                                    className="mb-1 block text-xs font-medium text-foreground"
                                  >
                                    Module preset
                                  </label>
                                  <select
                                    id={`custom-${module.code}`}
                                    value={selectedCustomId}
                                    onChange={(event) =>
                                      handleCustomModuleChange(
                                        module,
                                        event.target.value,
                                      )
                                    }
                                    className="h-8 w-full rounded-control border border-border bg-surface px-2.5 text-xs text-foreground"
                                  >
                                    {hasLevels && (
                                      <option value="">
                                        Standard access level (slider)
                                      </option>
                                    )}
                                    {parentCustomModules.map((cm) => (
                                      <option key={cm.id} value={cm.id}>
                                        {cm.display_name} ({cm.rights.length}{' '}
                                        rights)
                                      </option>
                                    ))}
                                  </select>
                                </div>
                              )}

                              {!selectedCustomId && selectedIndex >= 0 && (
                                <div>
                                  <div className="mb-2 flex items-center justify-between">
                                    <label
                                      htmlFor={`level-${module.code}`}
                                      className="text-xs font-medium text-foreground"
                                    >
                                      Access Level
                                    </label>

                                    <span className="text-xs font-semibold text-primary">
                                      {audienceLevels[selectedIndex].display_name}
                                    </span>
                                  </div>

                                  <input
                                    id={`level-${module.code}`}
                                    type="range"
                                    min={0}
                                    max={audienceLevels.length - 1}
                                    step={1}
                                    value={selectedIndex}
                                    onChange={(event) => {
                                      const level =
                                        audienceLevels[
                                          Number(event.target.value)
                                        ]

                                      if (level) {
                                        handleLevelChange(
                                          module.code,
                                          level.code,
                                        )
                                      }
                                    }}
                                    className="h-2 w-full cursor-pointer accent-primary"
                                    aria-label={`${module.display_name} access level`}
                                    aria-valuetext={
                                      audienceLevels[selectedIndex].display_name
                                    }
                                  />

                                  <div className="mt-1 flex justify-between gap-2">
                                    {audienceLevels.map((level) => (
                                      <span
                                        key={level.code}
                                        className="text-[10px] text-muted"
                                      >
                                        {level.display_name}
                                      </span>
                                    ))}
                                  </div>
                                </div>
                              )}

                              {(activeCustomModule
                                ? activeCustomModule.rights
                                : unlockedLevelRights
                              ).length > 0 && (
                                <div className="flex flex-wrap gap-1.5 pt-1">
                                  {(activeCustomModule
                                    ? activeCustomModule.rights
                                    : unlockedLevelRights
                                  ).map((right) => (
                                    <span
                                      key={right.code}
                                      className="rounded-md bg-surface px-2 py-0.5 text-[10px] text-muted ring-1 ring-border"
                                    >
                                      {right.display_name}
                                    </span>
                                  ))}
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  )
                })
              )}
            </div>
          )}
        </div>

        {readOnlyScopes ? (
          <section className="space-y-2 rounded-control border border-border bg-surface p-3">
            <h3 className="text-sm font-semibold text-foreground-strong">Scopes</h3>
            <p className="text-xs text-muted">
              Department and batch scopes are managed within the organization workspace. Existing scopes are preserved below.
            </p>
            {selectedScopes.length === 0 ? (
              <p className="text-sm text-foreground">Organization-wide</p>
            ) : (
              <ul className="space-y-1 text-sm text-foreground">
                {selectedScopes.map((scope) => (
                  <li key={`${scope.type}-${scope.id}`}>
                    <span className="capitalize">{scope.type}</span>: {scope.name ?? scope.id}
                  </li>
                ))}
              </ul>
            )}
          </section>
        ) : (
          <ScopePicker
            value={selectedScopes}
            onChange={setSelectedScopes}
            onModeChange={setScopeMode}
            disabled={isSubmitting}
          />
        )}

        <div className="flex justify-end gap-2.5 pt-2">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            disabled={isSubmitting}
          >
            Cancel
          </Button>

          <Button
            type="submit"
            variant="primary"
            loading={isSubmitting}
            disabled={!isEdit && availableModules.length === 0}
          >
            {isEdit ? 'Save Changes' : 'Create Role'}
          </Button>
        </div>
      </form>
    </Dialog>
  )
}
