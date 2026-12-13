import { ShieldAlert, Layers } from 'lucide-react'
import { resolveCeilingState, type ResolveCeilingParams } from '@/lib/rights'
import type { AuthSubject, RightCode } from '@/types/auth'
import type { CeilingModuleItem, ModuleRecord } from '@/types/org'

interface CeilingNoticeProps {
  rights?: readonly RightCode[]
  subjects?: readonly AuthSubject[]
  ceilingModules?: readonly (CeilingModuleItem | ModuleRecord)[]
  visibleModules?: readonly ModuleRecord[]
  fullCatalogModules?: readonly ModuleRecord[]
  screenTitle?: string
  showModuleBreakdown?: boolean
}

export function CeilingNotice({
  rights = [],
  subjects = [],
  ceilingModules,
  visibleModules,
  fullCatalogModules,
  screenTitle = 'Workspace',
  showModuleBreakdown = false,
}: CeilingNoticeProps) {
  const params: ResolveCeilingParams = {
    rights,
    subjects,
    ceilingModules,
    visibleModules,
    fullCatalogModules,
  }
  const state = resolveCeilingState(params)

  if (state.tier === 'full') return null

  if (state.tier === 'empty') {
    return (
      <div className="rounded-card border border-amber-200 bg-amber-50/90 p-5 text-amber-950">
        <div className="flex items-start gap-3">
          <ShieldAlert size={20} className="mt-0.5 shrink-0 text-amber-700" aria-hidden="true" />
          <div className="space-y-1">
            <h3 className="text-sm font-semibold">
              No active modules enabled for {screenTitle}
            </h3>
            <p className="text-xs text-amber-900/85">
              Your academy ceiling currently has no granted modules for this account. Contact your
              organization administrator or Heftin platform team to activate modules.
            </p>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="rounded-card border border-primary/20 bg-primary-soft/45 px-4 py-3 text-foreground">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-medium text-foreground-strong">
          <Layers size={14} className="text-primary" aria-hidden="true" />
          <span>
            {screenTitle}: {state.grantedCount} of {state.totalCount} modules active in your plan ceiling
          </span>
        </div>
      </div>
      {showModuleBreakdown && state.displayModules.length > 0 && (
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {state.displayModules.map((mod) => (
            <span
              key={mod.code}
              className={
                mod.is_granted
                  ? 'rounded-sm border border-primary/25 bg-surface-elevated px-2 py-0.5 text-[11px] font-medium text-primary-dark'
                  : 'rounded-sm border border-border bg-surface px-2 py-0.5 text-[11px] text-muted line-through'
              }
            >
              {mod.display_name}
            </span>
          ))}
        </div>
      )}
    </div>
  )
}
