import type {
  OrganizationCeiling,
  RoleModuleIn,
} from '@/types/extra-admin'

type ExtraAdminRightsSelectorProps = {
  ceiling: OrganizationCeiling
  selectedModules: RoleModuleIn[]
  onChange: (modules: RoleModuleIn[]) => void
  disabled?: boolean
}

export function ExtraAdminRightsSelector({
  ceiling,
  selectedModules,
  onChange,
  disabled = false,
}: ExtraAdminRightsSelectorProps) {
  // Read modules from the backend response.
  // Only active subjects and capabilities are available for selection.
  const availableModules = ceiling.items
    .filter(
      (module) =>
        module.is_active &&
        (module.kind === 'subject' ||
          module.kind === 'capability'),
    )
    .map((module) => ({
      ...module,
      levels: module.levels.filter(
        (level) => level.audience === 'staff',
      ),
    }))
    .filter((module) => module.levels.length > 0)
    .sort((a, b) => a.sort_order - b.sort_order)

  function isSelected(moduleCode: string, levelCode: string) {
    return selectedModules.some(
      (item) =>
        item.module === moduleCode &&
        item.level === levelCode &&
        item.custom_module_id === null,
    )
  }

  function toggleModule(moduleCode: string, levelCode: string) {
    if (disabled) return

    const exists = isSelected(moduleCode, levelCode)

    if (exists) {
      onChange(
        selectedModules.filter(
          (item) =>
            !(
              item.module === moduleCode &&
              item.level === levelCode &&
              item.custom_module_id === null
            ),
        ),
      )
      return
    }

    // Validate the selection against the available ceiling.
    const module = availableModules.find(
      (item) => item.code === moduleCode,
    )

    const validLevel = module?.levels.find(
      (level) => level.code === levelCode,
    )

    if (!module || !validLevel) return

    onChange([
      ...selectedModules.filter((item) => item.module !== moduleCode),
      {
        module: moduleCode,
        level: levelCode,
        custom_module_id: null,
      },
    ])
  }

  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-foreground-strong">
            Assign module access
          </h2>

          <p className="mt-1 text-sm text-muted">
            Select staff access levels available in your organization's ceiling.
          </p>
        </div>

        <span className="shrink-0 rounded-full bg-primary-soft px-3 py-1 text-sm font-medium text-primary-dark">
          {selectedModules.length} selected
        </span>
      </div>

      {availableModules.length === 0 ? (
        <div className="rounded-control border border-border p-4 text-sm text-muted">
          No active staff module levels are available in your organization's ceiling.
        </div>
      ) : (
        <div className="space-y-4">
          {availableModules.map((module) => (
            <div
              key={`${module.kind}-${module.code}`}
              className="space-y-3 rounded-control border border-border bg-surface p-4"
            >
              <div>
                <h3 className="text-sm font-semibold text-foreground-strong">
                  {module.display_name}
                </h3>

                {module.description && (
                  <p className="mt-1 text-xs text-muted">
                    {module.description}
                  </p>
                )}
              </div>

              <div className="space-y-2">
                {module.levels.map((level) => {
                  const checked = isSelected(
                    module.code,
                    level.code,
                  )

                  return (
                    <div
                      key={`${module.code}-${level.code}`}
                      className="rounded-control border border-border p-3"
                    >
                      <label className="flex cursor-pointer items-start gap-3">
                        <input
                          type="checkbox"
                          checked={checked}
                          disabled={disabled}
                          onChange={() =>
                            toggleModule(module.code, level.code)
                          }
                          className="mt-1 size-4 accent-primary"
                        />

                        <span className="min-w-0 flex-1">
                          <span className="block text-sm font-medium text-foreground-strong">
                            {level.display_name}
                          </span>

                          <span className="mt-1 block text-xs text-muted">
                            {level.code}
                          </span>
                        </span>
                      </label>

                      {level.adds.length > 0 && (
                        <div className="ml-7 mt-3 space-y-1">
                          <p className="text-xs font-medium text-muted">
                            Included rights
                          </p>

                          {level.adds.map((right) => (
                            <div
                              key={right.code}
                              className="flex items-start gap-2 text-xs text-muted"
                            >
                              <span className="text-primary">✓</span>

                              <span>
                                {right.display_name}
                                <span className="ml-1 opacity-70">
                                  ({right.code})
                                </span>
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
