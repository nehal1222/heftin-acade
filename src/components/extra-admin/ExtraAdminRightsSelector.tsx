import { useMemo, useState } from 'react'
import { RotateCcw, Search } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import type { OrganizationCeiling, RoleModuleIn } from '@/types/extra-admin'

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
  const [search, setSearch] = useState('')

  const availableModules = useMemo(
    () =>
      ceiling.items
        .filter(
          (module) =>
            module.is_active &&
            (module.kind === 'subject' || module.kind === 'capability'),
        )
        .map((module) => ({
          ...module,
          levels: module.levels.filter((level) => level.audience === 'staff'),
        }))
        .filter((module) => module.levels.length > 0)
        .sort((a, b) => a.sort_order - b.sort_order),
    [ceiling.items],
  )

  const filteredModules = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return availableModules
    return availableModules.filter(
      (mod) =>
        mod.display_name.toLowerCase().includes(q) ||
        (mod.description?.toLowerCase().includes(q) ?? false) ||
        mod.levels.some(
          (lvl) =>
            lvl.display_name.toLowerCase().includes(q) ||
            lvl.adds.some((r) => r.display_name.toLowerCase().includes(q)),
        ),
    )
  }, [availableModules, search])

  function getSelectedLevel(moduleCode: string): string {
    const match = selectedModules.find(
      (item) => item.module === moduleCode && item.custom_module_id === null,
    )
    return match?.level ?? ''
  }

  function handleLevelSelect(moduleCode: string, levelCode: string) {
    if (disabled) return

    if (!levelCode) {
      onChange(
        selectedModules.filter(
          (item) => !(item.module === moduleCode && item.custom_module_id === null),
        ),
      )
      return
    }

    const mod = availableModules.find((item) => item.code === moduleCode)
    const validLevel = mod?.levels.find((level) => level.code === levelCode)
    if (!mod || !validLevel) return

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
    <section className="space-y-3 rounded-lg border border-border bg-surface p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-foreground-strong">
            Assign module access
          </h2>
          <p className="text-xs text-muted">
            Choose an access option for the modules this staff role should manage.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="rounded-full bg-primary-soft px-3 py-1 text-xs font-semibold text-primary-dark">
            {selectedModules.length} selected
          </span>
          {selectedModules.length > 0 && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={disabled}
              onClick={() => onChange([])}
            >
              <RotateCcw size={12} className="mr-1" />
              Clear
            </Button>
          )}
        </div>
      </div>

      {availableModules.length === 0 ? (
        <div className="rounded-control border border-border bg-card p-4 text-sm text-muted">
          No active staff module options are available in your organization.
        </div>
      ) : (
        <>
          <div className="relative max-w-xs">
            <Search
              size={13}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
            />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter modules..."
              aria-label="Filter modules"
              className="h-8 pl-8 text-xs"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            {filteredModules.map((module) => {
              const selectedLevelCode = getSelectedLevel(module.code)
              const selectedLevelObj = module.levels.find(
                (lvl) => lvl.code === selectedLevelCode,
              )

              return (
                <div
                  key={`${module.kind}-${module.code}`}
                  className={`space-y-2 rounded-md border p-3 transition-colors ${
                    selectedLevelCode
                      ? 'border-primary bg-primary-soft/20'
                      : 'border-border bg-card'
                  }`}
                >
                  <div>
                    <label
                      htmlFor={`mod-opt-${module.code}`}
                      className="block text-sm font-semibold text-foreground-strong"
                    >
                      {module.display_name}
                    </label>
                    {module.description && (
                      <p className="mt-0.5 line-clamp-1 text-[11px] text-muted">
                        {module.description}
                      </p>
                    )}
                  </div>

                  <Select
                    id={`mod-opt-${module.code}`}
                    value={selectedLevelCode}
                    disabled={disabled}
                    onChange={(e) => handleLevelSelect(module.code, e.target.value)}
                    className="h-9 text-xs"
                  >
                    <option value="">No access</option>
                    {module.levels.map((level) => (
                      <option key={level.code} value={level.code}>
                        {level.display_name}
                      </option>
                    ))}
                  </Select>

                  {selectedLevelObj && selectedLevelObj.adds.length > 0 && (
                    <p className="text-[11px] leading-relaxed text-primary-dark">
                      Includes:{' '}
                      {selectedLevelObj.adds.map((r) => r.display_name).join(', ')}
                    </p>
                  )}
                </div>
              )
            })}
          </div>
        </>
      )}
    </section>
  )
}
