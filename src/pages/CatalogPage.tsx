import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Lock, Plus, Search, Trash2 } from 'lucide-react'
import { AppLayout } from '@/layouts/AppLayout'
import { Alert } from '@/components/ui/Alert'
import { AsyncState } from '@/components/ui/AsyncState'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Checkbox } from '@/components/ui/Checkbox'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { Dialog } from '@/components/ui/Dialog'
import { FormField } from '@/components/ui/FormField'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/Table'
import {
  StatusPill,
  WorkspaceHeader,
  WorkspaceTabs,
} from '@/components/dashboard/DashboardPrimitives'
import { ModuleBundlesPanel } from '@/components/platform/ModuleBundlesPanel'
import { useAuth } from '@/contexts/useAuth'
import { getApiState } from '@/lib/api-state'
import { getErrorMessage } from '@/lib/axios'
import {
  ACTOR_DISPLAY_ORDER,
  MODULE_AUDIENCE_POLICY_LABELS,
  RIGHT_SPECIFICATIONS,
  RIGHTS,
  resolveActorsForModule,
  resolveActorsForRight,
  resolveModuleAudiencePolicy,
  type ModuleAudiencePolicy,
} from '@/lib/rights'
import { academyWorkspaceService } from '@/services/academy-workspace.service'
import { catalogService } from '@/services/catalog.service'
import { moduleBundleService } from '@/services/module-bundle.service'
import type { ModuleOut, RightOut } from '@/types/catalog'

type AudienceFilter = 'all' | ModuleAudiencePolicy
export type CatalogTab = 'rights' | 'bundles' | 'modules'
type RightStatusFilter = 'all' | 'active' | 'inactive'
type RightScopeFilter = 'all' | 'tenant' | 'platform'
type ModuleKindFilter = 'all' | 'subject' | 'capability'

export function CatalogPage({ initialTab }: { initialTab?: CatalogTab }) {
  const { user, access, hasRight } = useAuth()
  const [searchParams, setSearchParams] = useSearchParams()
  const canEditCatalog = access.heftin_admin
  const canViewBundles =
    canEditCatalog ||
    hasRight(RIGHTS.PLATFORM_CATALOG_VIEW) ||
    hasRight(RIGHTS.PLATFORM_CEILINGS_EDIT)

  const requestedTab = searchParams.get('tab') as CatalogTab | null
  const activeTab: CatalogTab =
    requestedTab === 'bundles' && canViewBundles
      ? 'bundles'
      : requestedTab === 'modules'
        ? 'modules'
        : requestedTab === 'rights'
          ? 'rights'
          : initialTab === 'bundles' && canViewBundles
            ? 'bundles'
            : initialTab ?? 'rights'

  function handleTabChange(nextTab: CatalogTab) {
    const next = new URLSearchParams(searchParams)
    next.set('tab', nextTab)
    setSearchParams(next, { replace: true })
  }

  const [modules, setModules] = useState<ModuleOut[]>([])
  const [apiRights, setApiRights] = useState<RightOut[]>([])
  const [bundleCount, setBundleCount] = useState<number>(0)
  const [search, setSearch] = useState('')
  const [audienceFilter, setAudienceFilter] = useState<AudienceFilter>('all')
  const [moduleKindFilter, setModuleKindFilter] = useState<ModuleKindFilter>('all')
  const [moduleRoleFilter, setModuleRoleFilter] = useState<string>('all')
  const [moduleStatusFilter, setModuleStatusFilter] = useState<RightStatusFilter>('all')
  const [rightSearch, setRightSearch] = useState('')
  const [rightRoleFilter, setRightRoleFilter] = useState<string>('all')
  const [rightModuleFilter, setRightModuleFilter] = useState<string>('all')
  const [rightScopeFilter, setRightScopeFilter] = useState<RightScopeFilter>('all')
  const [rightStatusFilter, setRightStatusFilter] = useState<RightStatusFilter>('all')
  const [state, setState] = useState<'loading' | 'empty' | 'error' | 'forbidden' | 'notFound'>('loading')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState<string | null>(null)

  const [addRightModal, setAddRightModal] = useState<{ moduleCode: string; levelCode: string } | null>(null)
  const [selectedRightCodes, setSelectedRightCodes] = useState<string[]>([])

  const [addModOpen, setAddModOpen] = useState(false)
  const [newModCode, setNewModCode] = useState('')
  const [newModName, setNewModName] = useState('')
  const [newModKind, setNewModKind] = useState<'subject' | 'capability'>('subject')
  const [newModAudience, setNewModAudience] = useState<ModuleAudiencePolicy>('both')
  const [newModDesc, setNewModDesc] = useState('')
  const [deletingModule, setDeletingModule] = useState<ModuleOut | null>(null)

  const refreshBundleCount = useCallback(async () => {
    if (!canViewBundles) return
    try {
      const items = await moduleBundleService.listAllBundles()
      setBundleCount(items.length)
    } catch {
      // Non-blocking count
    }
  }, [canViewBundles])

  const load = useCallback(async () => {
    setState('loading')
    setError('')
    try {
      const [modulesResult, rightsResult] = await Promise.all([
        catalogService.listModules(),
        catalogService.listRights().catch(() => [] as RightOut[]),
      ])
      const merged = academyWorkspaceService.getCustomCatalog(modulesResult)
      setModules(merged)
      setApiRights(rightsResult)
      setState('empty')
    } catch (err) {
      setState(getApiState(err))
      setError(getErrorMessage(err, 'Unable to load the rights catalog.'))
    }
  }, [])

  useEffect(() => {
    void load()
    void refreshBundleCount()
  }, [load, refreshBundleCount])

  const moduleNameMap = useMemo(() => {
    const map = new Map<string, string>()
    map.set('platform', 'Platform')
    for (const mod of modules) {
      map.set(mod.code, mod.display_name || mod.code)
    }
    return map
  }, [modules])

  const catalogRights = useMemo(() => {
    const byKey = new Map<
      string,
      {
        key: string
        code: string
        display_name: string
        description: string
        moduleCode: string
        moduleLabel: string
        actors: string[]
        isPlatform: boolean
        isActive: boolean
      }
    >()

    function upsertRight(item: RightOut) {
      const moduleCode =
        item.module ??
        (item.code.includes('.') ? item.code.slice(0, item.code.indexOf('.')) : 'general')
      const key = `${moduleCode}:${item.code}`
      const spec = RIGHT_SPECIFICATIONS[item.code]
      const isPlatform = item.is_platform || item.code.startsWith('platform.')
      const actors = resolveActorsForRight(item.code, {
        audience: item.audience,
        isPlatform,
        moduleCode: item.module,
        catalogModules: modules,
      })

      const existing = byKey.get(key)
      if (existing) {
        const mergedActors = Array.from(new Set([...existing.actors, ...actors]))
        existing.actors = mergedActors
        return
      }

      byKey.set(key, {
        key,
        code: item.code,
        display_name: spec?.label ?? item.display_name ?? item.code,
        description: spec?.description ?? item.description ?? '',
        moduleCode,
        moduleLabel: moduleNameMap.get(moduleCode) ?? moduleCode,
        actors,
        isPlatform,
        isActive: item.is_active,
      })
    }

    for (const r of apiRights) {
      upsertRight(r)
    }

    // Ensure rights added dynamically to catalog module levels also appear
    for (const mod of modules) {
      for (const lvl of mod.levels ?? []) {
        for (const add of lvl.adds ?? []) {
          upsertRight({
            code: add.code,
            display_name: add.display_name,
            description: add.description ?? RIGHT_SPECIFICATIONS[add.code]?.description ?? `${mod.display_name} — ${lvl.display_name}`,
            module: mod.code,
            level: lvl.code,
            audience: lvl.audience,
            subject_bound: mod.subject_bound,
            is_platform: false,
            is_active: mod.is_active,
          })
        }
      }
    }

    // Ensure platform rights are represented when viewing the full catalog
    if (canViewBundles) {
      for (const spec of Object.values(RIGHT_SPECIFICATIONS)) {
        if (!spec.code.startsWith('platform.')) continue
        upsertRight({
          code: spec.code,
          display_name: spec.label,
          description: spec.description,
          module: 'platform',
          level: 'platform_admin',
          audience: 'staff',
          subject_bound: false,
          is_platform: true,
          is_active: true,
        })
      }
    }

    return Array.from(byKey.values()).sort((a, b) => {
      const modCmp = a.moduleLabel.localeCompare(b.moduleLabel)
      if (modCmp !== 0) return modCmp
      return a.display_name.localeCompare(b.display_name)
    })
  }, [apiRights, modules, moduleNameMap, canViewBundles])

  const rightModuleOptions = useMemo(() => {
    const map = new Map<string, string>()
    for (const item of catalogRights) {
      map.set(item.moduleCode, item.moduleLabel)
    }
    return Array.from(map.entries())
      .map(([code, label]) => ({ code, label }))
      .sort((a, b) => a.label.localeCompare(b.label))
  }, [catalogRights])

  const rightStatusCounts = useMemo(() => {
    const active = catalogRights.filter((r) => r.isActive).length
    return {
      all: catalogRights.length,
      active,
      inactive: catalogRights.length - active,
    }
  }, [catalogRights])

  const filteredRights = useMemo(() => {
    const q = rightSearch.trim().toLowerCase()
    return catalogRights.filter((item) => {
      if (rightRoleFilter !== 'all' && !item.actors.includes(rightRoleFilter)) return false
      if (rightModuleFilter !== 'all' && item.moduleCode !== rightModuleFilter) return false
      if (rightScopeFilter === 'platform' && !item.isPlatform) return false
      if (rightScopeFilter === 'tenant' && item.isPlatform) return false
      if (rightStatusFilter === 'active' && !item.isActive) return false
      if (rightStatusFilter === 'inactive' && item.isActive) return false
      if (!q) return true
      return `${item.display_name} ${item.code} ${item.description} ${item.moduleLabel} ${item.actors.join(' ')}`
        .toLowerCase()
        .includes(q)
    })
  }, [
    catalogRights,
    rightSearch,
    rightRoleFilter,
    rightModuleFilter,
    rightScopeFilter,
    rightStatusFilter,
  ])

  const hasActiveRightFilters =
    Boolean(rightSearch.trim()) ||
    rightRoleFilter !== 'all' ||
    rightModuleFilter !== 'all' ||
    rightScopeFilter !== 'all' ||
    rightStatusFilter !== 'all'

  function clearRightFilters() {
    setRightSearch('')
    setRightRoleFilter('all')
    setRightModuleFilter('all')
    setRightScopeFilter('all')
    setRightStatusFilter('all')
  }

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase()

    return modules.filter((module) => {
      const policy = resolveModuleAudiencePolicy(module)
      if (audienceFilter !== 'all' && policy !== audienceFilter) {
        return false
      }
      if (moduleKindFilter !== 'all' && module.kind !== moduleKindFilter) {
        return false
      }
      if (moduleStatusFilter === 'active' && !module.is_active) {
        return false
      }
      if (moduleStatusFilter === 'inactive' && module.is_active) {
        return false
      }
      if (moduleRoleFilter !== 'all') {
        const actors = resolveActorsForModule(module.code, modules)
        if (!actors.includes(moduleRoleFilter)) return false
      }
      if (!query) return true
      const levelRightsText = (module.levels ?? [])
        .flatMap((lvl) => lvl.adds.map((r) => `${r.code} ${r.display_name}`))
        .join(' ')
      return `${module.code} ${module.display_name} ${module.description ?? ''} ${MODULE_AUDIENCE_POLICY_LABELS[policy]} ${levelRightsText}`
        .toLowerCase()
        .includes(query)
    })
  }, [modules, search, audienceFilter, moduleKindFilter, moduleRoleFilter, moduleStatusFilter])

  const hasActiveModuleFilters =
    Boolean(search.trim()) ||
    audienceFilter !== 'all' ||
    moduleKindFilter !== 'all' ||
    moduleRoleFilter !== 'all' ||
    moduleStatusFilter !== 'all'

  function clearModuleFilters() {
    setSearch('')
    setAudienceFilter('all')
    setModuleKindFilter('all')
    setModuleRoleFilter('all')
    setModuleStatusFilter('all')
  }

  function handleUpdateAudiencePolicy(moduleCode: string, policy: ModuleAudiencePolicy) {
    const next = modules.map((mod) => {
      if (mod.code !== moduleCode) return mod
      const existingLevels = [...(mod.levels ?? [])]
      const hasStaff = existingLevels.some((lvl) => lvl.audience === 'staff')
      const hasStudent = existingLevels.some((lvl) => lvl.audience === 'student')

      if ((policy === 'student_only' || policy === 'both') && !hasStudent) {
        existingLevels.push({
          code: 'student_view',
          display_name: 'Student Access',
          rank: 1,
          audience: 'student',
          adds: [{ code: `${mod.code}.view`, display_name: `Access ${mod.display_name}` }],
        })
      }
      if ((policy === 'staff_only' || policy === 'both') && !hasStaff) {
        existingLevels.push({
          code: 'staff_manage',
          display_name: 'Staff Manager',
          rank: 1,
          audience: 'staff',
          adds: [{ code: `${mod.code}.manage`, display_name: `Manage ${mod.display_name}` }],
        })
      }

      return {
        ...mod,
        audience_policy: policy,
        levels: existingLevels,
      }
    })
    setModules(academyWorkspaceService.saveCustomCatalog(next))
    academyWorkspaceService.logActivity({
      actor: user?.full_name || 'Super Admin',
      actorId: user?.id,
      actorEmail: user?.email,
      role: 'Super Admin',
      action: `Set module audience to ${MODULE_AUDIENCE_POLICY_LABELS[policy]}`,
      target: moduleCode,
      category: 'access',
    })
    setNotice(
      `Updated "${moduleCode}" audience policy to ${MODULE_AUDIENCE_POLICY_LABELS[policy]}.`,
    )
  }

  const activeAddModule = useMemo(
    () => (addRightModal ? modules.find((m) => m.code === addRightModal.moduleCode) ?? null : null),
    [addRightModal, modules],
  )

  const activeAddLevels = useMemo(() => activeAddModule?.levels ?? [], [activeAddModule])

  const activeAddLevel = useMemo(() => {
    if (!addRightModal || activeAddLevels.length === 0) return null
    return activeAddLevels.find((l) => l.code === addRightModal.levelCode) ?? activeAddLevels[0]
  }, [addRightModal, activeAddLevels])

  const capabilityOptions = useMemo(() => {
    if (!activeAddModule) {
      return [] as Array<{ code: string; label: string; description: string }>
    }
    const modCode = activeAddModule.code
    const modName = activeAddModule.display_name
    const lowerName = modName.toLowerCase()
    const map = new Map<string, { code: string; label: string; description: string }>()

    for (const existing of activeAddLevel?.adds ?? []) {
      const spec = RIGHT_SPECIFICATIONS[existing.code]
      map.set(existing.code, {
        code: existing.code,
        label: existing.display_name || spec?.label || existing.code,
        description:
          existing.description || spec?.description || `Can use ${existing.display_name.toLowerCase()}.`,
      })
    }

    for (const spec of Object.values(RIGHT_SPECIFICATIONS)) {
      if (!spec.code.startsWith(`${modCode}.`)) continue
      if (!map.has(spec.code)) {
        map.set(spec.code, {
          code: spec.code,
          label: spec.label,
          description: spec.description,
        })
      }
    }

    const commonActions = [
      {
        suffix: 'view',
        label: `View ${modName}`,
        description: `Can browse and read ${lowerName} items.`,
      },
      {
        suffix: 'create',
        label: `Create ${modName}`,
        description: `Can add new entries inside ${lowerName}.`,
      },
      {
        suffix: 'edit',
        label: `Edit ${modName}`,
        description: `Can modify existing ${lowerName} records.`,
      },
      {
        suffix: 'schedule',
        label: `Schedule / Assign ${modName}`,
        description: `Can assign or schedule ${lowerName} for batches.`,
      },
      {
        suffix: 'publish',
        label: `Publish ${modName}`,
        description: `Can publish ${lowerName} updates live to learners.`,
      },
      {
        suffix: 'approve',
        label: `Approve ${modName}`,
        description: `Can review and approve pending ${lowerName} changes.`,
      },
      {
        suffix: 'export',
        label: `Export ${modName}`,
        description: `Can download and export ${lowerName} reports.`,
      },
      {
        suffix: 'bulk_manage',
        label: `Bulk Manage ${modName}`,
        description: `Can import or update multiple ${lowerName} records at once.`,
      },
      {
        suffix: 'audit',
        label: `View ${modName} Audit Trail`,
        description: `Can inspect past changes and activity in ${lowerName}.`,
      },
      {
        suffix: 'deactivate',
        label: `Deactivate / Archive ${modName}`,
        description: `Can pause or archive ${lowerName} items without deleting them.`,
      },
      {
        suffix: 'delete',
        label: `Delete ${modName}`,
        description: `Can permanently remove ${lowerName} items.`,
      },
      {
        suffix: 'settings',
        label: `Configure ${modName} Settings`,
        description: `Can change rules and preferences for ${lowerName}.`,
      },
    ]

    for (const action of commonActions) {
      const code = `${modCode}.${action.suffix}`
      if (!map.has(code)) {
        map.set(code, {
          code,
          label: action.label,
          description: action.description,
        })
      }
    }

    return Array.from(map.values())
  }, [activeAddModule, activeAddLevel])

  function openAddRightModal(moduleCode: string, levelCode: string) {
    const mod = modules.find((m) => m.code === moduleCode)
    const lvl = mod?.levels?.find((l) => l.code === levelCode) ?? mod?.levels?.[0]
    setAddRightModal({ moduleCode, levelCode: lvl?.code ?? levelCode })
    setSelectedRightCodes((lvl?.adds ?? []).map((r) => r.code))
  }

  function toggleCapability(code: string) {
    setSelectedRightCodes((prev) =>
      prev.includes(code) ? prev.filter((item) => item !== code) : [...prev, code],
    )
  }

  function handleSaveRights(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!addRightModal || !activeAddModule || !activeAddLevel) return

    const optionMap = new Map(capabilityOptions.map((opt) => [opt.code, opt]))
    const nextAdds = selectedRightCodes.map((code) => {
      const existing = activeAddLevel.adds.find((r) => r.code === code)
      const opt = optionMap.get(code)
      return {
        code,
        display_name: existing?.display_name || opt?.label || code,
        description: existing?.description || opt?.description,
        reason: existing?.reason,
      }
    })

    const targetLevelCode = activeAddLevel.code
    const next = modules.map((mod) => {
      if (mod.code !== addRightModal.moduleCode) return mod
      return {
        ...mod,
        levels: (mod.levels ?? []).map((lvl) =>
          lvl.code === targetLevelCode ? { ...lvl, adds: nextAdds } : lvl,
        ),
      }
    })

    setModules(academyWorkspaceService.saveCustomCatalog(next))
    academyWorkspaceService.logActivity({
      actor: user?.full_name || 'Super Admin',
      actorId: user?.id,
      actorEmail: user?.email,
      role: 'Super Admin',
      action: `Updated permissions (${nextAdds.length} allowed)`,
      target: `${addRightModal.moduleCode} / ${targetLevelCode}`,
      category: 'access',
    })
    setAddRightModal(null)
    setNotice(
      `Saved ${nextAdds.length} permission${nextAdds.length === 1 ? '' : 's'} for ${activeAddModule.display_name} (${activeAddLevel.display_name}).`,
    )
  }

  function handleRemoveRight(moduleCode: string, levelCode: string, code: string) {
    const next = modules.map((mod) => {
      if (mod.code !== moduleCode) return mod
      return {
        ...mod,
        levels: (mod.levels ?? []).map((lvl) =>
          lvl.code === levelCode
            ? { ...lvl, adds: lvl.adds.filter((r) => r.code !== code) }
            : lvl,
        ),
      }
    })
    setModules(academyWorkspaceService.saveCustomCatalog(next))
    setNotice(`Removed right "${code}".`)
  }

  function handleAddModule(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const code = newModCode.trim().toLowerCase().replace(/[^a-z0-9_]+/g, '_')
    if (!code || !newModName.trim()) return

    const levels: ModuleOut['levels'] = []
    if (newModAudience === 'student_only' || newModAudience === 'both') {
      levels.push({
        code: 'student_view',
        display_name: 'Student Access',
        rank: 1,
        audience: 'student',
        adds: [{ code: `${code}.view`, display_name: `View ${newModName.trim()}` }],
      })
    }
    if (newModAudience === 'staff_only' || newModAudience === 'both') {
      levels.push(
        {
          code: 'view',
          display_name: 'Viewer',
          rank: 1,
          audience: 'staff',
          adds: [{ code: `${code}.view`, display_name: `View ${newModName.trim()}` }],
        },
        {
          code: 'manage',
          display_name: 'Manager',
          rank: 2,
          audience: 'staff',
          adds: [{ code: `${code}.manage`, display_name: `Manage ${newModName.trim()}` }],
        },
      )
    }

    const created: ModuleOut = {
      code,
      display_name: newModName.trim(),
      kind: newModKind,
      audience_policy: newModAudience,
      description: newModDesc.trim() || null,
      subject_bound: newModKind === 'subject',
      sort_order: modules.length + 1,
      is_active: true,
      levels,
    }
    setModules(academyWorkspaceService.saveCustomCatalog([created, ...modules]))
    academyWorkspaceService.logActivity({
      actor: user?.full_name || 'Super Admin',
      actorId: user?.id,
      actorEmail: user?.email,
      role: 'Super Admin',
      action: `Added catalog module "${created.display_name}"`,
      target: MODULE_AUDIENCE_POLICY_LABELS[newModAudience],
      category: 'access',
    })
    setAddModOpen(false)
    setNewModCode('')
    setNewModName('')
    setNewModAudience('both')
    setNewModDesc('')
    setNotice(`Module "${created.display_name}" added to catalog.`)
  }

  function handleConfirmDeleteModule() {
    if (!deletingModule) return
    const next = modules.filter((m) => m.code !== deletingModule.code)
    setModules(academyWorkspaceService.saveCustomCatalog(next))
    academyWorkspaceService.logActivity({
      actor: user?.full_name || 'Super Admin',
      actorId: user?.id,
      actorEmail: user?.email,
      role: 'Super Admin',
      action: `Deleted catalog module "${deletingModule.display_name}"`,
      target: deletingModule.code,
      category: 'access',
    })
    setNotice(`Module "${deletingModule.display_name}" removed from catalog.`)
    setDeletingModule(null)
  }

  return (
    <AppLayout>
      <div className="mx-auto max-w-6xl space-y-6">
        <WorkspaceHeader
          initials="RC"
          title="Rights Catalog"
          subtitle={
            canEditCatalog
              ? 'Everything people can be allowed to do in Heftin Academy. Grant modules, bundles, and rights to each academy on the Academy Access page.'
              : 'Read-only catalog of rights, modules, and access levels available within your organization ceiling.'
          }
          meta={[
            { label: 'Rights', value: catalogRights.length },
            ...(canViewBundles ? [{ label: 'Bundles', value: bundleCount }] : []),
            { label: 'Modules', value: modules.length },
          ]}
          actions={
            canEditCatalog ? (
              <Button size="sm" onClick={() => setAddModOpen(true)}>
                <Plus size={14} className="mr-1.5" />
                Add Module
              </Button>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-3 py-1 text-xs font-semibold text-muted">
                <Lock size={12} />
                Read-only catalog
              </span>
            )
          }
        />

        {notice && (
          <Alert variant="success" onDismiss={() => setNotice(null)}>
            {notice}
          </Alert>
        )}

        <div className="grid gap-3 md:grid-cols-3">
          <div className="rounded-lg border border-border bg-card p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-primary">Right</p>
            <p className="mt-1 text-xs leading-relaxed text-muted">
              One thing a person can do in Heftin Academy, for example &ldquo;View &amp; Attempt Tests&rdquo; or &ldquo;Mark &amp; Update Attendance&rdquo;.
            </p>
          </div>
          <div className="rounded-lg border border-border bg-card p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-primary">Module</p>
            <p className="mt-1 text-xs leading-relaxed text-muted">
              A group of related rights, for example everything to do with Attendance, Tests &amp; Exams, or Roles &amp; Rights.
            </p>
          </div>
          <div className="rounded-lg border border-border bg-card p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-primary">Bundle</p>
            <p className="mt-1 text-xs leading-relaxed text-muted">
              A ready-made set of rights and modules you can give to an academy in one step, like a plan.
            </p>
          </div>
        </div>

        <WorkspaceTabs
          tabs={[
            { id: 'rights' as const, label: 'Rights', count: catalogRights.length },
            ...(canViewBundles
              ? [{ id: 'bundles' as const, label: 'Bundles', count: bundleCount }]
              : []),
            { id: 'modules' as const, label: 'Modules', count: modules.length },
          ]}
          active={activeTab}
          onChange={handleTabChange}
        />

        {activeTab === 'bundles' && canViewBundles ? (
          <ModuleBundlesPanel
            canEdit={hasRight(RIGHTS.PLATFORM_CEILINGS_EDIT)}
            catalogModules={modules}
            onBundlesChanged={() => void refreshBundleCount()}
          />
        ) : activeTab === 'rights' ? (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-card p-3">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="mr-1 text-xs font-semibold text-muted">Role:</span>
                <button
                  type="button"
                  onClick={() => setRightRoleFilter('all')}
                  className={`rounded-full border px-2.5 py-1 text-xs font-medium transition-colors ${
                    rightRoleFilter === 'all'
                      ? 'border-primary bg-primary text-primary-foreground'
                      : 'border-border bg-surface text-muted hover:text-foreground'
                  }`}
                >
                  All roles
                </button>
                {ACTOR_DISPLAY_ORDER.map((role) => (
                  <button
                    key={role}
                    type="button"
                    onClick={() => setRightRoleFilter(role)}
                    className={`rounded-full border px-2.5 py-1 text-xs font-medium transition-colors ${
                      rightRoleFilter === role
                        ? 'border-primary bg-primary text-primary-foreground'
                        : 'border-border bg-surface text-muted hover:text-foreground'
                    }`}
                  >
                    {role}
                  </button>
                ))}
              </div>

              {hasActiveRightFilters && (
                <button
                  type="button"
                  onClick={clearRightFilters}
                  className="text-xs font-semibold text-primary hover:underline"
                >
                  Clear all filters
                </button>
              )}
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-12">
              <div className="relative lg:col-span-4">
                <Search
                  size={14}
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
                />
                <Input
                  type="search"
                  value={rightSearch}
                  onChange={(event) => setRightSearch(event.target.value)}
                  placeholder="Search rights by name, code, or description..."
                  aria-label="Search rights"
                  className="pl-8"
                />
              </div>

              <div className="lg:col-span-3">
                <Select
                  aria-label="Filter rights by module"
                  value={rightModuleFilter}
                  onChange={(e) => setRightModuleFilter(e.target.value)}
                >
                  <option value="all">All modules</option>
                  {rightModuleOptions.map((mod) => (
                    <option key={mod.code} value={mod.code}>
                      {mod.label}
                    </option>
                  ))}
                </Select>
              </div>

              <div className="lg:col-span-2">
                <Select
                  aria-label="Filter rights by scope"
                  value={rightScopeFilter}
                  onChange={(e) => setRightScopeFilter(e.target.value as RightScopeFilter)}
                >
                  <option value="all">All scopes</option>
                  <option value="tenant">Academy / Tenant</option>
                  <option value="platform">Platform only (Heftin)</option>
                </Select>
              </div>

              <div className="flex items-center justify-end lg:col-span-3">
                <div className="flex w-full items-center justify-between gap-1 rounded-control border border-border bg-surface p-1 sm:w-auto">
                  {(
                    [
                      { id: 'all', label: 'All', count: rightStatusCounts.all },
                      { id: 'active', label: 'Active', count: rightStatusCounts.active },
                      { id: 'inactive', label: 'Inactive', count: rightStatusCounts.inactive },
                    ] as const
                  ).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setRightStatusFilter(item.id)}
                      className={`rounded px-2.5 py-1 text-xs font-semibold transition-colors ${
                        rightStatusFilter === item.id
                          ? 'bg-primary text-primary-foreground shadow-sm'
                          : 'text-muted hover:text-foreground'
                      }`}
                    >
                      {item.label} ({item.count})
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {state === 'loading' ? (
              <AsyncState state="loading" />
            ) : state === 'forbidden' ? (
              <AsyncState state="forbidden" rightCode="platform.catalog.view" />
            ) : state === 'error' ? (
              <AsyncState
                state="error"
                title="Could not load the rights catalog"
                description={error}
                onRetry={() => void load()}
              />
            ) : filteredRights.length === 0 ? (
              <AsyncState
                state="empty"
                title="No rights match your filters"
                description="Try clearing the search query or selecting All modules."
              />
            ) : (
              <Card className="space-y-3">
                <p className="text-xs text-muted">
                  Showing {filteredRights.length} of {catalogRights.length} right
                  {catalogRights.length === 1 ? '' : 's'}
                </p>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Right</TableHead>
                      <TableHead>Module</TableHead>
                      <TableHead>Who it is for</TableHead>
                      <TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredRights.map((right) => (
                      <TableRow key={right.key}>
                        <TableCell>
                          <p className="font-medium text-foreground-strong">{right.display_name}</p>
                          <p className="mt-0.5 font-mono text-[11px] text-primary">{right.code}</p>
                          {right.description && (
                            <p className="mt-0.5 max-w-md text-xs text-muted">
                              {right.description}
                            </p>
                          )}
                        </TableCell>
                        <TableCell>
                          <span className="rounded border border-border bg-surface px-2 py-0.5 text-xs font-medium text-foreground">
                            {right.moduleLabel}
                          </span>
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-wrap gap-1">
                            {right.actors.map((actor) => (
                              <span
                                key={actor}
                                className="rounded-full border border-primary/20 bg-primary-soft/25 px-2 py-0.5 text-[11px] font-medium text-primary-dark"
                              >
                                {actor}
                              </span>
                            ))}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <StatusPill tone={right.isActive ? 'active' : 'neutral'}>
                              {right.isActive ? 'Active' : 'Inactive'}
                            </StatusPill>
                            {right.isPlatform && (
                              <span className="rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                                Heftin only
                              </span>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </Card>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-card p-3">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="mr-1 text-xs font-semibold text-muted">Role:</span>
                <button
                  type="button"
                  onClick={() => setModuleRoleFilter('all')}
                  className={`rounded-full border px-2.5 py-1 text-xs font-medium transition-colors ${
                    moduleRoleFilter === 'all'
                      ? 'border-primary bg-primary text-primary-foreground'
                      : 'border-border bg-surface text-muted hover:text-foreground'
                  }`}
                >
                  All roles
                </button>
                {ACTOR_DISPLAY_ORDER.map((role) => (
                  <button
                    key={role}
                    type="button"
                    onClick={() => setModuleRoleFilter(role)}
                    className={`rounded-full border px-2.5 py-1 text-xs font-medium transition-colors ${
                      moduleRoleFilter === role
                        ? 'border-primary bg-primary text-primary-foreground'
                        : 'border-border bg-surface text-muted hover:text-foreground'
                    }`}
                  >
                    {role}
                  </button>
                ))}
              </div>

              {hasActiveModuleFilters && (
                <button
                  type="button"
                  onClick={clearModuleFilters}
                  className="text-xs font-semibold text-primary hover:underline"
                >
                  Clear all filters
                </button>
              )}
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-12">
              <div className="relative lg:col-span-4">
                <Search
                  size={14}
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
                />
                <Input
                  type="search"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search modules, descriptions, or right codes..."
                  aria-label="Search modules"
                  className="pl-8"
                />
              </div>

              <div className="lg:col-span-2">
                <Select
                  aria-label="Filter modules by kind"
                  value={moduleKindFilter}
                  onChange={(e) => setModuleKindFilter(e.target.value as ModuleKindFilter)}
                >
                  <option value="all">All kinds</option>
                  <option value="subject">Subjects</option>
                  <option value="capability">Capabilities</option>
                </Select>
              </div>

              <div className="lg:col-span-3">
                <Select
                  aria-label="Filter modules by audience"
                  value={audienceFilter}
                  onChange={(e) => setAudienceFilter(e.target.value as AudienceFilter)}
                >
                  <option value="all">All audiences</option>
                  <option value="staff_only">{MODULE_AUDIENCE_POLICY_LABELS.staff_only}</option>
                  <option value="student_only">{MODULE_AUDIENCE_POLICY_LABELS.student_only}</option>
                  <option value="both">{MODULE_AUDIENCE_POLICY_LABELS.both}</option>
                </Select>
              </div>

              <div className="flex items-center justify-end lg:col-span-3">
                <div className="flex items-center gap-1 rounded-control border border-border bg-surface p-1">
                  {(['all', 'active', 'inactive'] as const).map((status) => (
                    <button
                      key={status}
                      type="button"
                      onClick={() => setModuleStatusFilter(status)}
                      className={`rounded px-2.5 py-1 text-xs font-semibold capitalize transition-colors ${
                        moduleStatusFilter === status
                          ? 'bg-primary text-primary-foreground shadow-sm'
                          : 'text-muted hover:text-foreground'
                      }`}
                    >
                      {status}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {state === 'loading' && <AsyncState state="loading" />}
            {state === 'forbidden' && (
              <AsyncState state="forbidden" rightCode="platform.catalog.view" />
            )}
            {state === 'notFound' && <AsyncState state="notFound" />}
            {state === 'error' && (
              <AsyncState
                state="error"
                title="Could not load the rights catalog"
                description={error}
                onRetry={() => void load()}
              />
            )}
        {state === 'empty' && modules.length === 0 && (
          <AsyncState state="empty" description="No modules are available in the catalog." />
        )}
        {state === 'empty' && modules.length > 0 && filtered.length === 0 && (
          <AsyncState
            state="empty"
            title="No modules match your filters"
            description="Try clearing your search or audience filter."
          />
        )}

        {filtered.length > 0 && (
          <div className="grid gap-4 md:grid-cols-2">
            {filtered.map((module) => {
              const policy = resolveModuleAudiencePolicy(module)
              const visibleLevels = [...(module.levels ?? [])]
                .filter((lvl) => {
                  if (policy === 'staff_only') return lvl.audience === 'staff'
                  if (policy === 'student_only') return lvl.audience === 'student'
                  return true
                })
                .sort((a, b) => a.rank - b.rank)

              return (
                <Card key={module.code} className="space-y-4">
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h2 className="text-base font-semibold text-foreground-strong">
                          {module.display_name}
                        </h2>
                        <p className="mt-0.5 text-xs text-muted">
                          {module.description ?? module.code}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className="rounded-full border border-border px-2 py-0.5 text-[11px] capitalize text-muted">
                          {module.kind}
                        </span>
                        {canEditCatalog && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            aria-label={`Delete ${module.display_name}`}
                            title="Delete module"
                            onClick={() => setDeletingModule(module)}
                          >
                            <Trash2 size={13} className="text-danger" />
                          </Button>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border bg-surface px-3 py-2 text-xs">
                      <span className="font-medium text-muted">Module Audience:</span>
                      {canEditCatalog ? (
                        <Select
                          aria-label={`Audience policy for ${module.display_name}`}
                          value={policy}
                          onChange={(e) =>
                            handleUpdateAudiencePolicy(
                              module.code,
                              e.target.value as ModuleAudiencePolicy,
                            )
                          }
                          className="h-7 w-48 text-xs"
                        >
                          <option value="staff_only">Staff Only</option>
                          <option value="student_only">Student Only</option>
                          <option value="both">Both Staff &amp; Students</option>
                        </Select>
                      ) : (
                        <span className="rounded-full border border-primary/25 bg-primary-soft/30 px-2.5 py-0.5 font-semibold text-primary">
                          {MODULE_AUDIENCE_POLICY_LABELS[policy]}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="space-y-3">
                    {visibleLevels.map((level) => (
                      <div key={level.code} className="rounded-md border border-border bg-surface p-3">
                        <div className="flex items-center justify-between gap-2 text-sm font-medium">
                          <span>
                            {level.display_name}{' '}
                            <span className="text-xs font-normal capitalize text-muted">
                              ({level.audience})
                            </span>
                          </span>
                          {canEditCatalog && (
                            <button
                              type="button"
                              onClick={() => openAddRightModal(module.code, level.code)}
                              className="text-xs font-semibold text-primary hover:underline"
                            >
                              Edit permissions
                            </button>
                          )}
                        </div>
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {level.adds.map((right) => {
                            const spec = RIGHT_SPECIFICATIONS[right.code]
                            const tipParts = [
                              right.code,
                              right.description ?? spec?.description,
                              right.reason ? `Why: ${right.reason}` : undefined,
                            ].filter(Boolean)
                            return (
                              <span
                                key={right.code}
                                className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-2.5 py-1 text-xs text-foreground"
                                title={tipParts.join(' \u2014 ')}
                              >
                                <span>{right.display_name}</span>
                                <span className="font-mono text-[10px] text-muted">{right.code}</span>
                                {canEditCatalog && (
                                  <button
                                    type="button"
                                    aria-label={`Remove ${right.code}`}
                                    onClick={() =>
                                      handleRemoveRight(module.code, level.code, right.code)
                                    }
                                    className="text-muted hover:text-danger"
                                  >
                                    <Trash2 size={11} />
                                  </button>
                                )}
                              </span>
                            )
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                </Card>
              )
            })}
          </div>
        )}
          </div>
        )}
      </div>

      <Dialog
        open={Boolean(addRightModal)}
        onClose={() => setAddRightModal(null)}
        title="Configure permissions"
        description="Tick what this level can do and leave restricted actions unticked."
        className="max-w-2xl"
      >
        <form onSubmit={handleSaveRights} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Module" htmlFor="rc-module">
              <Select
                id="rc-module"
                value={addRightModal?.moduleCode ?? ''}
                onChange={(e) => {
                  const nextModCode = e.target.value
                  const nextMod = modules.find((m) => m.code === nextModCode)
                  const nextLvl = nextMod?.levels?.[0]
                  setAddRightModal({ moduleCode: nextModCode, levelCode: nextLvl?.code ?? '' })
                  setSelectedRightCodes((nextLvl?.adds ?? []).map((r) => r.code))
                }}
              >
                {modules.map((mod) => (
                  <option key={mod.code} value={mod.code}>
                    {mod.display_name} ({mod.code})
                  </option>
                ))}
              </Select>
            </FormField>

            <FormField label="Access level" htmlFor="rc-level">
              <Select
                id="rc-level"
                value={activeAddLevel?.code ?? ''}
                onChange={(e) => {
                  if (!addRightModal) return
                  const nextLvl = activeAddLevels.find((l) => l.code === e.target.value)
                  setAddRightModal({ ...addRightModal, levelCode: e.target.value })
                  setSelectedRightCodes((nextLvl?.adds ?? []).map((r) => r.code))
                }}
              >
                {activeAddLevels.map((lvl) => (
                  <option key={lvl.code} value={lvl.code}>
                    {lvl.display_name} ({lvl.audience})
                  </option>
                ))}
              </Select>
            </FormField>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 rounded-control border border-border bg-surface px-3 py-2 text-xs">
            <span className="font-medium text-foreground-strong">
              {selectedRightCodes.length} allowed (can do) ·{' '}
              {Math.max(0, capabilityOptions.length - selectedRightCodes.length)} not allowed
            </span>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setSelectedRightCodes(capabilityOptions.map((opt) => opt.code))}
                className="font-semibold text-primary hover:underline"
              >
                Tick all
              </button>
              <button
                type="button"
                onClick={() =>
                  setSelectedRightCodes(
                    capabilityOptions
                      .filter((opt) => opt.code.endsWith('.view'))
                      .map((opt) => opt.code),
                  )
                }
                className="font-semibold text-muted hover:text-foreground hover:underline"
              >
                View only
              </button>
              <button
                type="button"
                onClick={() => setSelectedRightCodes([])}
                className="font-semibold text-muted hover:text-foreground hover:underline"
              >
                Clear all
              </button>
            </div>
          </div>

          <div className="grid max-h-80 gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
            {capabilityOptions.map((opt) => {
              const checked = selectedRightCodes.includes(opt.code)
              return (
                <label
                  key={opt.code}
                  className={`flex cursor-pointer items-start gap-2.5 rounded-control border p-3 transition-colors ${
                    checked
                      ? 'border-primary/40 bg-primary-soft/20'
                      : 'border-border bg-card hover:bg-surface'
                  }`}
                >
                  <Checkbox
                    checked={checked}
                    onChange={() => toggleCapability(opt.code)}
                    className="mt-0.5"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-foreground-strong">
                        {opt.label}
                      </span>
                      <span
                        className={`shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${
                          checked
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-surface text-muted'
                        }`}
                      >
                        {checked ? 'Can do' : 'Cannot'}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] leading-snug text-muted">{opt.description}</p>
                    <p className="mt-1 font-mono text-[10px] text-muted">{opt.code}</p>
                  </div>
                </label>
              )
            })}
          </div>

          <div className="flex justify-end gap-2 border-t border-border pt-4">
            <Button type="button" variant="outline" onClick={() => setAddRightModal(null)}>
              Cancel
            </Button>
            <Button type="submit">Save permissions</Button>
          </div>
        </form>
      </Dialog>

      <Dialog open={addModOpen} onClose={() => setAddModOpen(false)} title="Add module to catalog">
        <form onSubmit={handleAddModule} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <FormField label="Module name *" htmlFor="nm-name">
              <Input
                id="nm-name"
                value={newModName}
                onChange={(e) => setNewModName(e.target.value)}
                placeholder="e.g. Geography"
                required
              />
            </FormField>
            <FormField label="Module code *" htmlFor="nm-code">
              <Input
                id="nm-code"
                className="font-mono"
                value={newModCode}
                onChange={(e) => setNewModCode(e.target.value)}
                placeholder="geography"
                required
              />
            </FormField>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <FormField label="Kind" htmlFor="nm-kind">
              <Select
                id="nm-kind"
                value={newModKind}
                onChange={(e) => setNewModKind(e.target.value as 'subject' | 'capability')}
              >
                <option value="subject">Subject</option>
                <option value="capability">Capability</option>
              </Select>
            </FormField>
            <FormField label="Audience Policy" htmlFor="nm-aud">
              <Select
                id="nm-aud"
                value={newModAudience}
                onChange={(e) => setNewModAudience(e.target.value as ModuleAudiencePolicy)}
              >
                <option value="both">Both Staff &amp; Students</option>
                <option value="staff_only">Staff Only</option>
                <option value="student_only">Student Only</option>
              </Select>
            </FormField>
          </div>
          <FormField label="Description" htmlFor="nm-desc">
            <Input
              id="nm-desc"
              value={newModDesc}
              onChange={(e) => setNewModDesc(e.target.value)}
              placeholder="Short module description"
            />
          </FormField>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setAddModOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Add module</Button>
          </div>
        </form>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deletingModule)}
        onClose={() => setDeletingModule(null)}
        onConfirm={handleConfirmDeleteModule}
        title="Delete module from catalog?"
        message={
          deletingModule
            ? `Remove "${deletingModule.display_name}" (${deletingModule.code}) from the platform module catalog?`
            : ''
        }
        confirmText="Delete module"
        confirmVariant="danger"
      />
    </AppLayout>
  )
}