import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { ChevronDown, ChevronUp, Lock, Package, Plus, Shield, Trash2 } from 'lucide-react'
import { AppLayout } from '@/layouts/AppLayout'
import { Alert } from '@/components/ui/Alert'
import { AsyncState } from '@/components/ui/AsyncState'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { Dialog } from '@/components/ui/Dialog'
import { FormField } from '@/components/ui/FormField'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { WorkspaceHeader } from '@/components/dashboard/DashboardPrimitives'
import { useAuth } from '@/contexts/useAuth'
import { getApiState } from '@/lib/api-state'
import { getErrorMessage } from '@/lib/axios'
import { ENTITLEMENT_BUNDLES } from '@/lib/entitlement-bundles'
import {
  MODULE_AUDIENCE_POLICY_LABELS,
  RIGHT_SPECIFICATIONS,
  resolveModuleAudiencePolicy,
  type ModuleAudiencePolicy,
} from '@/lib/rights'
import { academyWorkspaceService } from '@/services/academy-workspace.service'
import { catalogService } from '@/services/catalog.service'
import type { ModuleOut } from '@/types/catalog'

type KindFilter = 'all' | 'subject' | 'capability'
type AudienceFilter = 'all' | ModuleAudiencePolicy

const ROLE_RIGHTS_SUMMARY: Array<{
  role: string
  scope: string
  summary: string
}> = [
  {
    role: 'Super Admin',
    scope: 'Platform-wide',
    summary:
      'Manages organizations, module ceilings, entitlement bundles, module audience policies, role locks, leads, and cross-org question banks.',
  },
  {
    role: 'Org Admin',
    scope: 'Organization Ceiling',
    summary:
      'Manages departments, batches, users, roles, custom modules, attendance, and submits module ceiling requests (cannot approve or bypass ceiling).',
  },
  {
    role: 'Faculty',
    scope: 'Assigned Academic Scope',
    summary:
      'Authors and publishes tests, manages question banks & study material, evaluates Mains scripts, and marks cohort attendance.',
  },
  {
    role: 'Student',
    scope: 'Enrolled Cohort',
    summary:
      'Attempts scheduled Prelims & Mains tests, reads assigned study material, and views personal attendance records in their profile.',
  },
  {
    role: 'Individual',
    scope: 'Self-Paced Account',
    summary:
      'Accesses self-paced Prelims & Mains practice, personal study materials, performance analytics, and personal activity history.',
  },
]

export function CatalogPage() {
  const { user, access } = useAuth()
  const canEditCatalog = access.heftin_admin

  const [modules, setModules] = useState<ModuleOut[]>([])
  const [search, setSearch] = useState('')
  const [kindFilter, setKindFilter] = useState<KindFilter>('all')
  const [audienceFilter, setAudienceFilter] = useState<AudienceFilter>('all')
  const [selectedBundleId, setSelectedBundleId] = useState<string | null>(null)
  const [showRightsMatrix, setShowRightsMatrix] = useState(false)
  const [state, setState] = useState<'loading' | 'empty' | 'error' | 'forbidden' | 'notFound'>('loading')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState<string | null>(null)

  const [addRightModal, setAddRightModal] = useState<{ moduleCode: string; levelCode: string } | null>(null)
  const [rightCode, setRightCode] = useState('')
  const [rightLabel, setRightLabel] = useState('')

  const [addModOpen, setAddModOpen] = useState(false)
  const [newModCode, setNewModCode] = useState('')
  const [newModName, setNewModName] = useState('')
  const [newModKind, setNewModKind] = useState<'subject' | 'capability'>('subject')
  const [newModAudience, setNewModAudience] = useState<ModuleAudiencePolicy>('both')
  const [newModDesc, setNewModDesc] = useState('')
  const [deletingModule, setDeletingModule] = useState<ModuleOut | null>(null)

  const load = useCallback(async () => {
    setState('loading')
    setError('')
    try {
      const result = await catalogService.listModules()
      const merged = academyWorkspaceService.getCustomCatalog(result)
      setModules(merged)
      setState('empty')
    } catch (err) {
      setState(getApiState(err))
      setError(getErrorMessage(err, 'Unable to load the rights catalog.'))
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const selectedBundle = useMemo(
    () => ENTITLEMENT_BUNDLES.find((bundle) => bundle.id === selectedBundleId) ?? null,
    [selectedBundleId],
  )

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase()
    const bundleSet = selectedBundle ? new Set(selectedBundle.modules) : null

    return modules.filter((module) => {
      if (bundleSet && !bundleSet.has(module.code)) return false
      if (kindFilter === 'subject' && module.kind !== 'subject') return false
      if (kindFilter === 'capability' && module.kind === 'subject') return false
      const policy = resolveModuleAudiencePolicy(module)
      if (audienceFilter !== 'all' && policy !== audienceFilter) {
        return false
      }
      if (!query) return true
      const levelRightsText = (module.levels ?? [])
        .flatMap((lvl) => lvl.adds.map((r) => `${r.code} ${r.display_name}`))
        .join(' ')
      return `${module.code} ${module.display_name} ${module.description ?? ''} ${MODULE_AUDIENCE_POLICY_LABELS[policy]} ${levelRightsText}`
        .toLowerCase()
        .includes(query)
    })
  }, [modules, search, kindFilter, audienceFilter, selectedBundle])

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

  function handleAddRight(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!addRightModal || !rightCode.trim() || !rightLabel.trim()) return

    const next = modules.map((mod) => {
      if (mod.code !== addRightModal.moduleCode) return mod
      return {
        ...mod,
        levels: (mod.levels ?? []).map((lvl) =>
          lvl.code === addRightModal.levelCode
            ? {
                ...lvl,
                adds: [
                  ...lvl.adds.filter((r) => r.code !== rightCode.trim()),
                  { code: rightCode.trim(), display_name: rightLabel.trim() },
                ],
              }
            : lvl,
        ),
      }
    })
    setModules(academyWorkspaceService.saveCustomCatalog(next))
    academyWorkspaceService.logActivity({
      actor: user?.full_name || 'Super Admin',
      actorId: user?.id,
      actorEmail: user?.email,
      role: 'Super Admin',
      action: `Added right "${rightCode.trim()}"`,
      target: `${addRightModal.moduleCode} / ${addRightModal.levelCode}`,
      category: 'access',
    })
    setAddRightModal(null)
    setRightCode('')
    setRightLabel('')
    setNotice('Right added to catalog.')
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
          title={canEditCatalog ? 'Rights Catalog & Bundles' : 'Module Catalog'}
          subtitle={
            canEditCatalog
              ? 'Standard modules, entitlement bundles, access levels, and rights assigned across Heftin Academy.'
              : 'Read-only catalog of modules, access levels, and rights available within your organization ceiling.'
          }
          meta={[
            { label: 'Modules', value: modules.length },
            { label: 'Subjects', value: modules.filter((m) => m.kind === 'subject').length },
            { label: 'Capabilities', value: modules.filter((m) => m.kind !== 'subject').length },
            ...(canEditCatalog
              ? [{ label: 'Bundles', value: ENTITLEMENT_BUNDLES.length }]
              : []),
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

        <Card className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Shield size={16} className="text-primary" />
              <div>
                <h2 className="text-sm font-semibold text-foreground-strong">
                  Role Rights Specification
                </h2>
                <p className="text-xs text-muted">
                  Clear permission boundaries across Super Admin, Org Admin, Faculty, Student, and Individual roles.
                </p>
              </div>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setShowRightsMatrix((prev) => !prev)}
            >
              {showRightsMatrix ? (
                <>
                  Hide matrix <ChevronUp size={14} className="ml-1" />
                </>
              ) : (
                <>
                  View matrix <ChevronDown size={14} className="ml-1" />
                </>
              )}
            </Button>
          </div>

          {showRightsMatrix && (
            <div className="grid gap-3 border-t border-border pt-3 md:grid-cols-2 lg:grid-cols-5">
              {ROLE_RIGHTS_SUMMARY.map((item) => (
                <div key={item.role} className="rounded-md border border-border bg-surface p-3">
                  <p className="text-xs font-semibold text-foreground-strong">{item.role}</p>
                  <p className="mt-0.5 text-[11px] font-medium text-primary">{item.scope}</p>
                  <p className="mt-1.5 text-[11px] leading-relaxed text-muted">{item.summary}</p>
                </div>
              ))}
            </div>
          )}
        </Card>

        {canEditCatalog && state === 'empty' && modules.length > 0 && (
          <Card className="space-y-4">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-2">
                <Package size={16} className="text-primary" />
                <div>
                  <h2 className="text-sm font-semibold text-foreground-strong">
                    Entitlement Bundles
                  </h2>
                  <p className="text-xs text-muted">
                    Select a bundle to filter the modules included in that preset, or apply bundles directly from Platform Administration.
                  </p>
                </div>
              </div>
              {selectedBundle && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setSelectedBundleId(null)}
                >
                  Clear bundle filter
                </Button>
              )}
            </div>

            <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-4">
              {ENTITLEMENT_BUNDLES.map((bundle) => {
                const active = selectedBundleId === bundle.id
                return (
                  <button
                    key={bundle.id}
                    type="button"
                    onClick={() =>
                      setSelectedBundleId(active ? null : bundle.id)
                    }
                    className={`rounded-control border p-3.5 text-left transition-colors ${
                      active
                        ? 'border-primary bg-primary-soft/30 shadow-xs'
                        : 'border-border bg-surface hover:border-primary/50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-foreground-strong">
                        {bundle.name}
                      </span>
                      <span className="rounded-full border border-border bg-card px-2 py-0.5 font-mono text-[10px] font-semibold text-primary">
                        {bundle.modules.length}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] font-medium text-foreground">
                      {bundle.tagline}
                    </p>
                    <p className="mt-1 line-clamp-2 text-[11px] text-muted">
                      {bundle.description}
                    </p>
                  </button>
                )
              })}
            </div>
          </Card>
        )}

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search modules, descriptions, or right codes..."
            aria-label="Search modules"
            className="sm:max-w-md"
          />

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 rounded-control border border-border bg-surface p-1">
              {(['all', 'subject', 'capability'] as const).map((kind) => (
                <button
                  key={kind}
                  type="button"
                  onClick={() => setKindFilter(kind)}
                  className={`rounded px-2.5 py-1 text-xs font-semibold capitalize transition-colors ${
                    kindFilter === kind
                      ? 'bg-primary text-primary-foreground shadow-sm'
                      : 'text-muted hover:text-foreground'
                  }`}
                >
                  {kind === 'all' ? 'All kinds' : `${kind}s`}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-1 rounded-control border border-border bg-surface p-1">
              {(['all', 'staff_only', 'student_only', 'both'] as const).map((aud) => (
                <button
                  key={aud}
                  type="button"
                  onClick={() => setAudienceFilter(aud)}
                  className={`rounded px-2.5 py-1 text-xs font-semibold transition-colors ${
                    audienceFilter === aud
                      ? 'bg-primary text-primary-foreground shadow-sm'
                      : 'text-muted hover:text-foreground'
                  }`}
                >
                  {aud === 'all' ? 'All audiences' : MODULE_AUDIENCE_POLICY_LABELS[aud]}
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
            description="Try clearing your search, bundle, kind, or audience filter."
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
                              onClick={() => {
                                setAddRightModal({ moduleCode: module.code, levelCode: level.code })
                                setRightCode(`${module.code}.`)
                                setRightLabel('')
                              }}
                              className="text-xs font-semibold text-primary hover:underline"
                            >
                              + Add right
                            </button>
                          )}
                        </div>
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {level.adds.map((right) => {
                            const spec = RIGHT_SPECIFICATIONS[right.code]
                            return (
                              <span
                                key={right.code}
                                className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-2.5 py-1 text-xs text-foreground"
                                title={spec ? `${spec.code}: ${spec.description}` : right.code}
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

      <Dialog
        open={Boolean(addRightModal)}
        onClose={() => setAddRightModal(null)}
        title="Add editable right"
      >
        <form onSubmit={handleAddRight} className="space-y-4">
          <FormField label="Right code *" htmlFor="rc-code">
            <Input
              id="rc-code"
              className="font-mono"
              value={rightCode}
              onChange={(e) => setRightCode(e.target.value)}
              placeholder="e.g. tests.export"
              required
            />
          </FormField>
          <FormField label="Display label *" htmlFor="rc-label">
            <Input
              id="rc-label"
              value={rightLabel}
              onChange={(e) => setRightLabel(e.target.value)}
              placeholder="e.g. Export test reports"
              required
            />
          </FormField>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setAddRightModal(null)}>
              Cancel
            </Button>
            <Button type="submit">Add right</Button>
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