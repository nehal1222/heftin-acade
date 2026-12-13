
import { useEffect, useMemo, useState } from 'react'
import {
  AlertCircle,
  Building2,
  Layers3,
  Globe,
  Loader2,
} from 'lucide-react'

import { batchService } from '@/services/batch.service'
import { departmentService } from '@/services/department.service'
import type { RoleScopeInput, ScopeType } from '@/types/roles'

export type ScopeMode = 'organization' | 'department' | 'batch'

type Department = {
  id: string
  name: string
}

type Batch = {
  id: string
  name: string
  department_id?: string | null
}

type ScopePickerProps = {
  value: RoleScopeInput[]
  onChange: (scopes: RoleScopeInput[]) => void
  onModeChange?: (mode: ScopeMode) => void
  disabled?: boolean
}

export function ScopePicker({
  value,
  onChange,
  onModeChange,
  disabled = false,
}: ScopePickerProps) {
  const [departments, setDepartments] = useState<Department[]>([])
  const [batches, setBatches] = useState<Batch[]>([])

  const [mode, setMode] = useState<ScopeMode>(
    value.length > 0 ? value[0].type : 'organization',
  )

  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Load departments and batches independently.
  // A failure in one request should not block the other.
  useEffect(() => {
    let isMounted = true

    async function loadScopeOptions() {
      setIsLoading(true)
      setError(null)

      const [departmentResult, batchResult] = await Promise.allSettled([
        departmentService
          .getDepartments()
          .then((items) => items.filter((item) => item.is_active)),
        batchService
          .getBatches()
          .then((items) => items.filter((item) => item.is_active)),
      ])

      if (!isMounted) return

      if (departmentResult.status === 'fulfilled') {
        setDepartments(departmentResult.value)
      } else {
        setDepartments([])
      }

      if (batchResult.status === 'fulfilled') {
        setBatches(batchResult.value)
      } else {
        setBatches([])
      }

      if (
        departmentResult.status === 'rejected' &&
        batchResult.status === 'rejected'
      ) {
        setError('Unable to load departments and batches.')
      } else if (departmentResult.status === 'rejected') {
        setError(
          'Departments are unavailable. Available batches can still be selected.',
        )
      } else if (batchResult.status === 'rejected') {
        setError('Unable to load batches.')
      }

      setIsLoading(false)
    }

    void loadScopeOptions()

    return () => {
      isMounted = false
    }
  }, [])

  // Synchronize the selected option when editing an existing role.
  useEffect(() => {
    // An empty scope array can mean organization-wide access
    // or a newly selected scope mode awaiting selections.
    // Preserve the user's selected mode.
    if (value.length === 0) {
      return
    }

    const scopeType = value[0].type

    if (value.some((scope) => scope.type !== scopeType)) {
      setError('Department and batch scopes cannot be mixed.')
      return
    }

    setError(null)
    setMode(scopeType)
    onModeChange?.(scopeType)
  }, [value, onModeChange])

  function handleModeChange(nextMode: ScopeMode) {
    if (disabled) return

    setMode(nextMode)
    setError(null)
    onModeChange?.(nextMode)

    // A role can have one scope type at a time.
    // Organization-wide means no scope restrictions.
    onChange([])
  }

  function handleSelectionChange(
    type: ScopeType,
    id: string,
    checked: boolean,
  ) {
    if (disabled || mode !== type) return

    const alreadySelected = value.some(
      (scope) => scope.type === type && scope.id === id,
    )

    let nextScopes: RoleScopeInput[]

    if (checked && !alreadySelected) {
      nextScopes = [...value, { type, id }]
    } else if (!checked) {
      nextScopes = value.filter(
        (scope) => !(scope.type === type && scope.id === id),
      )
    } else {
      return
    }

    setError(null)
    onChange(nextScopes)
  }

  function isSelected(type: ScopeType, id: string) {
    return value.some(
      (scope) => scope.type === type && scope.id === id,
    )
  }

  // Group batches under their departments.
  const groupedBatches = useMemo(
    () =>
      departments.map((department) => ({
        department,
        batches: batches.filter(
          (batch) => batch.department_id === department.id,
        ),
      })),
    [departments, batches],
  )

  // Keep unassigned batches and batches whose departments
  // were not returned by the API visible.
  const availableBatches = useMemo(
    () =>
      batches.filter(
        (batch) =>
          !batch.department_id ||
          !departments.some(
            (department) => department.id === batch.department_id,
          ),
      ),
    [batches, departments],
  )

  const selectedDepartmentCount = value.filter(
    (scope) => scope.type === 'department',
  ).length

  const selectedBatchCount = value.filter(
    (scope) => scope.type === 'batch',
  ).length

  const scopeOptions = [
    {
      id: 'organization' as const,
      title: 'Organization-wide',
      description: 'Access across the organization.',
      icon: Globe,
    },
    {
      id: 'department' as const,
      title: 'Department Scope',
      description: 'Select one or more departments.',
      icon: Building2,
    },
    {
      id: 'batch' as const,
      title: 'Batch Scope',
      description: 'Select specific batches.',
      icon: Layers3,
    },
  ]

  return (
    <div className="space-y-4 rounded-card border border-border/80 bg-surface-elevated p-4">
      <div>
        <h3 className="text-sm font-semibold text-foreground-strong">
          Access Scope
        </h3>

        <p className="mt-1 text-xs text-muted">
          Choose whether this role has organization-wide access or is
          restricted to selected departments or batches.
        </p>
      </div>

      {/* Three scope options */}
      <div className="grid gap-3 sm:grid-cols-3">
        {scopeOptions.map((option) => {
          const Icon = option.icon
          const isActive = mode === option.id

          return (
            <button
              key={option.id}
              type="button"
              disabled={disabled}
              onClick={() => handleModeChange(option.id)}
              aria-pressed={isActive}
              className={`flex items-start gap-3 rounded-control border p-3 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
                isActive
                  ? 'border-primary bg-primary/5'
                  : 'border-border hover:bg-surface'
              }`}
            >
              <Icon size={18} className="mt-0.5 shrink-0 text-primary" />

              <span>
                <span className="block text-xs font-semibold text-foreground">
                  {option.title}
                </span>

                <span className="mt-1 block text-[11px] text-muted">
                  {option.description}
                </span>
              </span>
            </button>
          )
        })}
      </div>

      {/* Loading */}
      {isLoading && (
        <div className="flex items-center gap-2 py-3 text-xs text-muted">
          <Loader2 size={15} className="animate-spin" />
          Loading departments and batches...
        </div>
      )}

      {/* Error / Partial availability */}
      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-control border border-danger/30 bg-danger/5 p-3 text-xs text-danger"
        >
          <AlertCircle size={15} className="mt-0.5 shrink-0" />
          {error}
        </div>
      )}

      {/* Organization-wide */}
      {mode === 'organization' && (
        <div className="rounded-control border border-primary/20 bg-primary/5 p-3">
          <p className="text-xs font-medium text-foreground">
            Organization-wide access selected
          </p>

          <p className="mt-1 text-xs text-muted">
            No department or batch restrictions will be applied to this role.
          </p>
        </div>
      )}

      {/* Department Scope */}
      {mode === 'department' && (
        <div className="space-y-3">
          <div>
            <h4 className="text-xs font-semibold text-foreground">
              Select Departments
            </h4>

            <p className="mt-1 text-[11px] text-muted">
              You can select one or more departments.
            </p>
          </div>

          {!isLoading && departments.length === 0 && (
            <p className="rounded-control bg-surface p-3 text-xs text-muted">
              No departments available.
            </p>
          )}

          {departments.map((department) => (
            <label
              key={department.id}
              className="flex cursor-pointer items-center gap-3 rounded-control border border-border p-3 hover:bg-surface"
            >
              <input
                type="checkbox"
                checked={isSelected('department', department.id)}
                disabled={disabled}
                onChange={(event) =>
                  handleSelectionChange(
                    'department',
                    department.id,
                    event.target.checked,
                  )
                }
                className="h-4 w-4 accent-primary"
              />

              <span className="text-xs font-medium text-foreground">
                {department.name}
              </span>
            </label>
          ))}

          <p className="border-t border-border pt-3 text-xs text-muted">
            Selected departments:{' '}
            <strong className="text-foreground">
              {selectedDepartmentCount}
            </strong>
          </p>
        </div>
      )}

      {/* Batch Scope */}
      {mode === 'batch' && (
        <div className="space-y-4">
          <div>
            <div className="flex items-center gap-2">
              <Layers3 size={15} className="text-primary" />

              <h4 className="text-xs font-semibold text-foreground">
                Select Batches
              </h4>
            </div>

            <p className="mt-1 text-[11px] text-muted">
              You can select one or more specific batches.
            </p>
          </div>

          {!isLoading && batches.length === 0 && (
            <p className="rounded-control bg-surface p-3 text-xs text-muted">
              No batches available.
            </p>
          )}

          {/* Batches grouped by department */}
          {groupedBatches.map(({ department, batches: departmentBatches }) =>
            departmentBatches.length > 0 ? (
              <div key={department.id} className="space-y-2">
                <h5 className="text-xs font-semibold text-foreground">
                  {department.name}
                </h5>

                {departmentBatches.map((batch) => (
                  <label
                    key={batch.id}
                    className="flex cursor-pointer items-center gap-3 rounded-control border border-border p-3 hover:bg-surface"
                  >
                    <input
                      type="checkbox"
                      checked={isSelected('batch', batch.id)}
                      disabled={disabled}
                      onChange={(event) =>
                        handleSelectionChange(
                          'batch',
                          batch.id,
                          event.target.checked,
                        )
                      }
                      className="h-4 w-4 accent-primary"
                    />

                    <span className="text-xs font-medium text-foreground">
                      {batch.name}
                    </span>
                  </label>
                ))}
              </div>
            ) : null,
          )}

          {/* Unassigned or unavailable department batches */}
          {availableBatches.length > 0 && (
            <div className="space-y-2">
              <h5 className="text-xs font-semibold text-foreground">
                Other / Unavailable Department
              </h5>

              {availableBatches.map((batch) => (
                <label
                  key={batch.id}
                  className="flex cursor-pointer items-center gap-3 rounded-control border border-border p-3 hover:bg-surface"
                >
                  <input
                    type="checkbox"
                    checked={isSelected('batch', batch.id)}
                    disabled={disabled}
                    onChange={(event) =>
                      handleSelectionChange(
                        'batch',
                        batch.id,
                        event.target.checked,
                      )
                    }
                    className="h-4 w-4 accent-primary"
                  />

                  <span className="text-xs font-medium text-foreground">
                    {batch.name}
                  </span>
                </label>
              ))}
            </div>
          )}

          <p className="border-t border-border pt-3 text-xs text-muted">
            Selected batches:{' '}
            <strong className="text-foreground">
              {selectedBatchCount}
            </strong>
          </p>
        </div>
      )}
    </div>
  )
}
