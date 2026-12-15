
import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { Checkbox } from '@/components/ui/Checkbox'
import { Dialog } from '@/components/ui/Dialog'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { useAuth } from '@/contexts/useAuth'
import { getErrorMessage, getFieldErrors } from '@/lib/axios'
import {
  getAvailableCustomModuleRights,
  sanitizeCustomModuleRights,
  validateCustomModuleRights,
} from '@/lib/custom-module-utils'
import { catalogService } from '@/services/catalog.service'
import { customModuleService } from '@/services/custom-module.service'
import type { ModuleOut, RightOut } from '@/types/catalog'
import type {
  CustomModule,
  CustomModuleAudience,
} from '@/types/custom-modules'

type CustomModuleModalProps = {
  open: boolean
  onClose: () => void
  onSaved: (module: CustomModule) => void
  customModule?: CustomModule | null
}

export function CustomModuleModal({
  open,
  onClose,
  onSaved,
  customModule,
}: CustomModuleModalProps) {
  const { rightsSet, access } = useAuth()

  const isEdit = Boolean(customModule)
  const isSuperAdmin = Boolean(access.heftin_admin)
  const isOrgAdmin = access.org_admin || isSuperAdmin

  const [modules, setModules] = useState<ModuleOut[]>([])
  const [moduleCode, setModuleCode] = useState('')
  const [rights, setRights] = useState<RightOut[]>([])
  const [selectedRights, setSelectedRights] = useState<string[]>([])
  const [audience, setAudience] = useState<CustomModuleAudience>('staff')

  const [name, setName] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [description, setDescription] = useState('')

  const [search, setSearch] = useState('')
  const [loadingModules, setLoadingModules] = useState(false)
  const [loadingRights, setLoadingRights] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const [error, setError] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})

  const availableRights = useMemo(
    () =>
      getAvailableCustomModuleRights({
        rights,
        moduleCode,
        audience,
        isOrgAdmin,
        rightsSet,
      }),
    [rights, moduleCode, audience, isOrgAdmin, rightsSet],
  )

  const filteredRights = useMemo(() => {
    const query = search.trim().toLowerCase()

    if (!query) return availableRights

    return availableRights.filter(
      (right) =>
        right.display_name.toLowerCase().includes(query) ||
        right.code.toLowerCase().includes(query) ||
        (right.level || '').toLowerCase().includes(query),
    )
  }, [availableRights, search])

  const groupedRights = useMemo(() => {
    const groups = new Map<string, RightOut[]>()

    filteredRights.forEach((right) => {
      const key = right.level || 'General'

      const items = groups.get(key) || []
      items.push(right)
      groups.set(key, items)
    })

    return Array.from(groups.entries())
  }, [filteredRights])

  useEffect(() => {
    if (!open) return

    let cancelled = false

    async function loadModules() {
      setLoadingModules(true)
      setError(null)
      setFieldErrors({})

      try {
        const result = await catalogService.listModules()

        if (cancelled) return

        const activeModules = result.filter((item) => item.is_active)

        setModules(activeModules)

        if (customModule) {
          setName(customModule.name)
          setDisplayName(customModule.display_name)
          setDescription(customModule.description || '')
          setModuleCode(customModule.module)
          setSelectedRights(
            customModule.rights?.map((right) => right.code) || [],
          )
          setAudience(customModule.audience)
        } else {
          setName('')
          setDisplayName('')
          setDescription('')
          setModuleCode('')
          setSelectedRights([])
          setAudience('staff')
        }
      } catch (err) {
        if (!cancelled) {
          setError(getErrorMessage(err, 'Failed to load available modules.'))
        }
      } finally {
        if (!cancelled) setLoadingModules(false)
      }
    }

    void loadModules()

    return () => {
      cancelled = true
    }
  }, [open, customModule])

  useEffect(() => {
    if (!open || !moduleCode) {
      setRights([])
      return
    }

    let cancelled = false

    async function loadRights() {
      setLoadingRights(true)

      try {
        const result = await catalogService.listRights({
          module: moduleCode,
        })

        if (!cancelled) {
          const moduleRights = result.filter((right) => right.module === moduleCode)
          setRights(moduleRights)
          setSelectedRights((prev) => {
            if (prev.length === 0) return prev
            const cleaned = sanitizeCustomModuleRights({
              rights: moduleRights,
              moduleCode,
              selectedRights: prev,
              audience,
              isOrgAdmin,
              rightsSet,
            })
            return cleaned
          })
        }
      } catch (err) {
        if (!cancelled) {
          setError(getErrorMessage(err, 'Failed to load module rights.'))
        }
      } finally {
        if (!cancelled) setLoadingRights(false)
      }
    }

    void loadRights()

    return () => {
      cancelled = true
    }
  }, [open, moduleCode, audience, isOrgAdmin, rightsSet])

  function handleModuleChange(value: string) {
    setModuleCode(value)
    setSelectedRights([])
    setSearch('')
    setError(null)
    setFieldErrors({})
  }

  function handleToggleRight(code: string) {
    const right = availableRights.find((item) => item.code === code)

    if (!right) return

    setSelectedRights((previous) =>
      previous.includes(code)
        ? previous.filter((item) => item !== code)
        : [...previous, code],
    )
  }

  function handleToggleLevel(items: RightOut[]) {
    const codes = items.map((item) => item.code)
    const allSelected = codes.every((code) => selectedRights.includes(code))

    setSelectedRights((previous) =>
      allSelected
        ? previous.filter((code) => !codes.includes(code))
        : Array.from(new Set([...previous, ...codes])),
    )
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    setError(null)
    setFieldErrors({})

    const trimmedName = name.trim()
    const trimmedDisplayName = displayName.trim()
    const trimmedDescription = description.trim()

    if (!isEdit && !trimmedName) {
      setFieldErrors({ name: 'Module name is required.' })
      return
    }

    if (!trimmedDisplayName) {
      setFieldErrors({ display_name: 'Display name is required.' })
      return
    }

    if (!moduleCode) {
      setError('Please select a parent module.')
      return
    }

    const validation = validateCustomModuleRights({
      rights,
      moduleCode,
      selectedRights,
      audience,
      isOrgAdmin,
      rightsSet,
      isEdit,
    })

    if (!validation.valid) {
      setError(
        validation.reason ||
          'Some selected rights are invalid. Please review your selection.',
      )
      return
    }

    const payloadRights = validation.rights

    setIsSubmitting(true)
    let updatedDetails: CustomModule | null = null

    try {
      let saved: CustomModule

      if (isEdit && customModule) {
        updatedDetails = await customModuleService.update(customModule.id, {
          ...(isSuperAdmin && trimmedName ? { name: trimmedName } : {}),
          display_name: trimmedDisplayName,
          description: trimmedDescription || null,
        })

        saved = await customModuleService.updateRights(customModule.id, {
          rights: payloadRights,
        })

        saved = { ...updatedDetails, ...saved }
      } else {
        saved = await customModuleService.create({
          module: moduleCode,
          name: trimmedName,
          display_name: trimmedDisplayName,
          description: trimmedDescription || null,
          audience,
          rights: payloadRights,
        })
      }

      onSaved(saved)
      onClose()
    } catch (err) {
      const baseMessage = getErrorMessage(err, 'Failed to save custom module.')
      if (updatedDetails) {
        setError(`Display details were saved, but updating rights failed: ${baseMessage}`)
        onSaved(updatedDetails)
      } else {
        setError(baseMessage)
      }

      const mapped = getFieldErrors(err)

      if (Object.keys(mapped).length > 0) {
        setFieldErrors(mapped)
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={isEdit ? 'Edit Custom Module' : 'Create Custom Module'}
      className="max-h-[92vh] max-w-2xl overflow-y-auto"
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        {error && (
          <Alert variant="error" title="Action Rejected">
            {error}
          </Alert>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="custom-module-name"
              className="mb-1 block text-xs font-semibold text-foreground"
            >
              Module Name <span className="text-danger">*</span>
            </label>

            <Input
              id="custom-module-name"
              value={name}
              disabled={isEdit && !isSuperAdmin}
              onChange={(event) => setName(event.target.value)}
              placeholder="e.g. invigilation"
              required={!isEdit || isSuperAdmin}
            />

            {fieldErrors.name && (
              <p className="mt-1 text-xs text-danger">{fieldErrors.name}</p>
            )}

            {isEdit && !isSuperAdmin && (
              <p className="mt-1 text-xs text-muted">
                The original module name cannot be changed.
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="custom-module-display-name"
              className="mb-1 block text-xs font-semibold text-foreground"
            >
              Display Name <span className="text-danger">*</span>
            </label>

            <Input
              id="custom-module-display-name"
              value={displayName}
              onChange={(event) => setDisplayName(event.target.value)}
              placeholder="e.g. Invigilation Package"
              required
            />

            {fieldErrors.display_name && (
              <p className="mt-1 text-xs text-danger">
                {fieldErrors.display_name}
              </p>
            )}
          </div>
        </div>

        <div>
          <label
            htmlFor="custom-module-description"
            className="mb-1 block text-xs font-semibold text-foreground"
          >
            Description
          </label>

          <Input
            id="custom-module-description"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="Describe the purpose of this custom module"
          />
        </div>

        <div>
          <label
            htmlFor="custom-module-parent"
            className="mb-1 block text-xs font-semibold text-foreground"
          >
            Parent Module <span className="text-danger">*</span>
          </label>

          <Select
            id="custom-module-parent"
            value={moduleCode}
            disabled={(isEdit && !isSuperAdmin) || loadingModules || modules.length === 0}
            onChange={(event) => handleModuleChange(event.target.value)}
            required
          >
            <option value="">
              {loadingModules ? 'Loading modules...' : 'Select a parent module'}
            </option>

            {modules.map((module) => (
              <option key={module.code} value={module.code}>
                {module.display_name}
              </option>
            ))}
          </Select>

          <p className="mt-1 text-xs text-muted">
            A custom module can contain rights from only one parent module.
          </p>
        </div>

        <div>
          <label
            htmlFor="custom-module-audience"
            className="mb-1 block text-xs font-semibold text-foreground"
          >
            Audience <span className="text-danger">*</span>
          </label>

          <Select
            id="custom-module-audience"
            value={audience}
            disabled={isEdit && !isSuperAdmin}
            onChange={(event) => {
              setAudience(event.target.value as CustomModuleAudience)
              setSelectedRights([])
            }}
          >
            <option value="staff">Staff</option>
            <option value="student">Student</option>
          </Select>

          <p className="mt-1 text-xs text-muted">
            All selected rights must belong to this audience.
          </p>
        </div>

        <div className="rounded-card border border-border/80 bg-surface-elevated p-4">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="text-sm font-semibold text-foreground-strong">
                Select Rights
              </h3>

              <p className="text-xs text-muted">
                {selectedRights.length} selected from {availableRights.length}{' '}
                available rights
              </p>
            </div>

            {selectedRights.length > 0 && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setSelectedRights([])}
              >
                Clear selection
              </Button>
            )}
          </div>

          {!moduleCode ? (
            <p className="py-8 text-center text-xs text-muted">
              Select a parent module to view its rights.
            </p>
          ) : loadingRights ? (
            <p className="py-8 text-center text-xs text-muted">
              Loading available rights...
            </p>
          ) : availableRights.length === 0 ? (
            <p className="py-8 text-center text-xs text-muted">
              No available rights for this module and audience.
            </p>
          ) : (
            <div className="mt-4 space-y-3">
              <Input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search rights..."
                aria-label="Search rights"
              />

              {groupedRights.length === 0 ? (
                <p className="py-5 text-center text-xs text-muted">
                  No rights match your search.
                </p>
              ) : (
                groupedRights.map(([level, items]) => {
                  const allSelected = items.every((item) =>
                    selectedRights.includes(item.code),
                  )

                  const selectedCount = items.filter((item) =>
                    selectedRights.includes(item.code),
                  ).length

                  return (
                    <div
                      key={level}
                      className="rounded-control border border-border/70 bg-surface/50 p-3"
                    >
                      <div className="flex items-center justify-between border-b border-border/60 pb-2">
                        <div>
                          <span className="text-xs font-bold text-foreground">
                            {level}
                          </span>

                          <span className="ml-2 text-xs text-muted">
                            {selectedCount} of {items.length}
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleToggleLevel(items)}
                          className="text-xs font-semibold text-primary hover:underline"
                        >
                          {allSelected ? 'Deselect all' : 'Select all'}
                        </button>
                      </div>

                      <div className="mt-3 grid gap-2 sm:grid-cols-2">
                        {items.map((right) => {
                          const checked = selectedRights.includes(right.code)

                          return (
                            <label
                              key={right.code}
                              className={`flex cursor-pointer items-start gap-2.5 rounded-control border p-2.5 transition-colors ${
                                checked
                                  ? 'border-primary-tint-4/80 bg-primary-soft/30'
                                  : 'border-border/60 bg-surface-elevated hover:border-primary-tint-4/50'
                              }`}
                            >
                              <Checkbox
                                checked={checked}
                                onChange={() => handleToggleRight(right.code)}
                                className="mt-0.5 shrink-0"
                              />

                              <span className="min-w-0">
                                <span className="block text-xs font-semibold text-foreground-strong">
                                  {right.display_name}
                                </span>

                                <span className="mt-0.5 block break-all text-[10px] text-muted">
                                  {right.code}
                                </span>

                                {right.description && (
                                  <span className="mt-1 block text-[11px] text-muted">
                                    {right.description}
                                  </span>
                                )}
                              </span>
                            </label>
                          )
                        })}
                      </div>
                    </div>
                  )
                })
              )}
            </div>
          )}
        </div>

        <div className="flex justify-end gap-2 pt-2">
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
            loading={isSubmitting}
            disabled={
              loadingModules ||
              loadingRights ||
              !moduleCode ||
              selectedRights.length === 0
            }
          >
            {isEdit ? 'Save Changes' : 'Create Custom Module'}
          </Button>
        </div>
      </form>
    </Dialog>
  )
}