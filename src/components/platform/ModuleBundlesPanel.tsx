import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { Copy, Eye, Pencil, Plus, Power, Search } from 'lucide-react'
import { Alert } from '@/components/ui/Alert'
import { AsyncState } from '@/components/ui/AsyncState'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Dialog } from '@/components/ui/Dialog'
import { FormField } from '@/components/ui/FormField'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { StatusPill } from '@/components/dashboard/DashboardPrimitives'
import { getApiState, type ApiStateKind } from '@/lib/api-state'
import { getErrorMessage } from '@/lib/axios'
import {
  ACTOR_DISPLAY_ORDER,
  resolveActorsForModule,
  resolveActorsForModules,
  TENANT_CEILING_MODULES,
} from '@/lib/rights'
import { catalogService } from '@/services/catalog.service'
import { moduleBundleService } from '@/services/module-bundle.service'
import type { ModuleOut } from '@/types/catalog'
import type { BundleOut } from '@/types/module-bundle'

type ModuleBundlesPanelProps = {
  canEdit: boolean
  catalogModules?: ModuleOut[]
  onBundlesChanged?: () => void
}

function countBundleRights(moduleCodes: readonly string[], modules: readonly ModuleOut[]): number {
  const codeSet = new Set(moduleCodes)
  const rightCodes = new Set<string>()
  for (const mod of modules) {
    if (!codeSet.has(mod.code)) continue
    for (const lvl of mod.levels ?? []) {
      for (const add of lvl.adds ?? []) {
        rightCodes.add(`${mod.code}:${add.code}`)
      }
    }
  }
  return rightCodes.size
}

function formatModuleTitle(name: string): string {
  const trimmed = name.trim()
  if (!trimmed) return trimmed
  if (trimmed.includes('_')) {
    return trimmed
      .split('_')
      .filter(Boolean)
      .map((part) => part[0].toUpperCase() + part.slice(1))
      .join(' ')
  }
  return trimmed[0] === trimmed[0].toLowerCase()
    ? trimmed[0].toUpperCase() + trimmed.slice(1)
    : trimmed
}

function formatDate(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  return date.toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    dateStyle: 'medium',
    timeStyle: 'short',
  })
}

export function ModuleBundlesPanel({
  canEdit,
  catalogModules: providedModules,
  onBundlesChanged,
}: ModuleBundlesPanelProps) {
  const [bundles, setBundles] = useState<BundleOut[]>([])
  const [total, setTotal] = useState(0)
  const [fetchedModules, setFetchedModules] = useState<ModuleOut[]>([])
  const catalogModules = providedModules ?? fetchedModules
  const [apiState, setApiState] = useState<ApiStateKind | 'ready'>('loading')
  const [loadError, setLoadError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)

  const [search, setSearch] = useState('')
  const [roleFilter, setRoleFilter] = useState<string>('all')
  const [moduleFilter, setModuleFilter] = useState<string>('all')
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all')
  const [togglingId, setTogglingId] = useState<string | null>(null)

  // Detail modal (GET /module-bundles/{bundle_id})
  const [detailBundle, setDetailBundle] = useState<BundleOut | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)

  // Create / Edit modal (POST / PUT /module-bundles/)
  const [editorOpen, setEditorOpen] = useState(false)
  const [editingBundle, setEditingBundle] = useState<BundleOut | null>(null)
  const [formName, setFormName] = useState('')
  const [formDescription, setFormDescription] = useState('')
  const [formModules, setFormModules] = useState<string[]>([])
  const [editorSearch, setEditorSearch] = useState('')
  const [editorRoleFilter, setEditorRoleFilter] = useState<string>('all')
  const [formError, setFormError] = useState<string | null>(null)
  const [savingForm, setSavingForm] = useState(false)

  // Copy modal (POST /module-bundles/{bundle_id}/copy)
  const [copyTarget, setCopyTarget] = useState<BundleOut | null>(null)
  const [copyName, setCopyName] = useState('')
  const [copyError, setCopyError] = useState<string | null>(null)
  const [copying, setCopying] = useState(false)

  const loadBundles = useCallback(async () => {
    setApiState('loading')
    setLoadError(null)
    try {
      const [page, modules] = await Promise.all([
        moduleBundleService.listBundles({
          is_active: statusFilter === 'all' ? undefined : statusFilter === 'active',
          search: search.trim() || undefined,
          skip: 0,
          limit: 100,
        }),
        providedModules
          ? Promise.resolve(providedModules)
          : catalogService.listModules().catch(() => [] as ModuleOut[]),
      ])
      setBundles(page.items)
      setTotal(page.total)
      if (!providedModules) {
        setFetchedModules(modules)
      }
      setApiState('ready')
    } catch (err) {
      const state = getApiState(err)
      setApiState(state)
      if (state !== 'forbidden') {
        setLoadError(getErrorMessage(err, 'Failed to load module bundles.'))
      }
    }
  }, [providedModules, search, statusFilter])

  useEffect(() => {
    void loadBundles()
  }, [loadBundles])

  const moduleOptions = useMemo(() => {
    const map = new Map<
      string,
      {
        code: string
        display_name: string
        kind: string
        category: 'Subjects' | 'Workspace' | 'Administration'
        actors: string[]
        rightsCount: number
      }
    >()
    for (const meta of TENANT_CEILING_MODULES) {
      map.set(meta.code, {
        code: meta.code,
        display_name: meta.display_name,
        kind: meta.kind,
        category: meta.category,
        actors: resolveActorsForModule(meta.code, catalogModules),
        rightsCount: countBundleRights([meta.code], catalogModules),
      })
    }
    for (const mod of catalogModules) {
      if (mod.code === 'platform') continue
      const existing = map.get(mod.code)
      map.set(mod.code, {
        code: mod.code,
        display_name: mod.display_name || mod.code,
        kind: mod.kind || 'capability',
        category:
          existing?.category ??
          (mod.kind === 'subject' ? 'Subjects' : 'Workspace'),
        actors: resolveActorsForModule(mod.code, catalogModules),
        rightsCount: countBundleRights([mod.code], catalogModules),
      })
    }
    return Array.from(map.values())
  }, [catalogModules])

  const groupedEditorModules = useMemo(() => {
    const q = editorSearch.trim().toLowerCase()
    const visible = moduleOptions.filter((mod) => {
      if (editorRoleFilter !== 'all' && !mod.actors.includes(editorRoleFilter)) return false
      if (!q) return true
      return `${mod.display_name} ${mod.code} ${mod.actors.join(' ')}`
        .toLowerCase()
        .includes(q)
    })

    const groups: Array<{
      id: 'Subjects' | 'Workspace' | 'Administration'
      label: string
      items: typeof visible
    }> = [
      {
        id: 'Subjects',
        label: 'Academic Subjects',
        items: visible.filter((m) => m.category === 'Subjects'),
      },
      {
        id: 'Workspace',
        label: 'Learning, Exams & Attendance',
        items: visible.filter((m) => m.category === 'Workspace'),
      },
      {
        id: 'Administration',
        label: 'Academy Administration',
        items: visible.filter((m) => m.category === 'Administration'),
      },
    ]

    return groups.filter((g) => g.items.length > 0)
  }, [moduleOptions, editorSearch, editorRoleFilter])

  async function handleInspectBundle(bundle: BundleOut) {
    setDetailBundle(bundle)
    setDetailLoading(true)
    try {
      const fresh = await moduleBundleService.getBundle(bundle.id)
      setDetailBundle(fresh)
      setBundles((prev) => prev.map((b) => (b.id === fresh.id ? fresh : b)))
    } catch {
      // Keep list snapshot if detail fetch fails.
    } finally {
      setDetailLoading(false)
    }
  }

  function openCreateModal() {
    setEditingBundle(null)
    setFormName('')
    setFormDescription('')
    setFormModules([])
    setEditorSearch('')
    setEditorRoleFilter('all')
    setFormError(null)
    setEditorOpen(true)
  }

  function openEditModal(bundle: BundleOut) {
    setEditingBundle(bundle)
    setFormName(bundle.name)
    setFormDescription(bundle.description ?? '')
    setFormModules(bundle.modules.map((m) => m.code))
    setEditorSearch('')
    setEditorRoleFilter('all')
    setFormError(null)
    setEditorOpen(true)
  }

  function toggleModuleCode(code: string) {
    setFormModules((prev) =>
      prev.includes(code) ? prev.filter((item) => item !== code) : [...prev, code],
    )
  }

  async function handleSaveBundle(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!canEdit) return
    if (formName.trim().length < 2) {
      setFormError('Bundle name must be at least 2 characters.')
      return
    }
    if (formModules.length === 0) {
      setFormError('Select at least 1 module for this bundle.')
      return
    }

    setSavingForm(true)
    setFormError(null)
    setActionError(null)
    try {
      const saved = editingBundle
        ? await moduleBundleService.updateBundle(editingBundle.id, {
            name: formName.trim(),
            description: formDescription.trim() || null,
            module_codes: formModules,
          })
        : await moduleBundleService.createBundle({
            name: formName.trim(),
            description: formDescription.trim() || null,
            module_codes: formModules,
          })

      setBundles((prev) =>
        editingBundle
          ? prev.map((b) => (b.id === saved.id ? saved : b))
          : [saved, ...prev],
      )
      if (!editingBundle) setTotal((t) => t + 1)
      setEditorOpen(false)
      setNotice(
        editingBundle
          ? `Updated bundle "${saved.name}".`
          : `Created bundle "${saved.name}".`,
      )
      onBundlesChanged?.()
    } catch (err) {
      setFormError(getErrorMessage(err, 'Failed to save bundle.'))
    } finally {
      setSavingForm(false)
    }
  }

  async function handleCopyBundle(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!copyTarget || !canEdit) return
    if (copyName.trim().length < 2) {
      setCopyError('Bundle name must be at least 2 characters.')
      return
    }
    setCopying(true)
    setCopyError(null)
    try {
      const copied = await moduleBundleService.copyBundle(copyTarget.id, {
        name: copyName.trim(),
      })
      setBundles((prev) => [copied, ...prev])
      setTotal((t) => t + 1)
      setCopyTarget(null)
      setCopyName('')
      setNotice(`Copied "${copyTarget.name}" to "${copied.name}".`)
      onBundlesChanged?.()
    } catch (err) {
      setCopyError(getErrorMessage(err, 'Failed to copy bundle.'))
    } finally {
      setCopying(false)
    }
  }

  async function handleToggleActive(bundle: BundleOut) {
    if (!canEdit) return
    setTogglingId(bundle.id)
    setActionError(null)
    try {
      const updated = bundle.is_active
        ? await moduleBundleService.deactivateBundle(bundle.id)
        : await moduleBundleService.activateBundle(bundle.id)
      setBundles((prev) => prev.map((b) => (b.id === updated.id ? updated : b)))
      setNotice(
        `Bundle "${updated.name}" ${updated.is_active ? 'activated' : 'deactivated'}.`,
      )
      onBundlesChanged?.()
    } catch (err) {
      setActionError(getErrorMessage(err, 'Failed to update bundle status.'))
    } finally {
      setTogglingId(null)
    }
  }

  const filteredBundles = useMemo(() => {
    return bundles.filter((bundle) => {
      if (moduleFilter !== 'all' && !bundle.modules.some((m) => m.code === moduleFilter)) {
        return false
      }
      if (roleFilter !== 'all') {
        const actors = resolveActorsForModules(
          bundle.modules.map((m) => m.code),
          catalogModules,
        )
        if (!actors.includes(roleFilter)) return false
      }
      return true
    })
  }, [bundles, moduleFilter, roleFilter, catalogModules])

  const hasActiveFilters =
    Boolean(search.trim()) ||
    roleFilter !== 'all' ||
    moduleFilter !== 'all' ||
    statusFilter !== 'all'

  function clearFilters() {
    setSearch('')
    setRoleFilter('all')
    setModuleFilter('all')
    setStatusFilter('all')
  }

  return (
    <div className="space-y-4">
      {notice && (
        <Alert variant="success" onDismiss={() => setNotice(null)}>
          {notice}
        </Alert>
      )}
      {actionError && (
        <Alert variant="error" onDismiss={() => setActionError(null)}>
          {actionError}
        </Alert>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-card p-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-xs font-semibold text-muted">Role:</span>
          <button
            type="button"
            onClick={() => setRoleFilter('all')}
            className={`rounded-full border px-2.5 py-1 text-xs font-medium transition-colors ${
              roleFilter === 'all'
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
              onClick={() => setRoleFilter(role)}
              className={`rounded-full border px-2.5 py-1 text-xs font-medium transition-colors ${
                roleFilter === role
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'border-border bg-surface text-muted hover:text-foreground'
              }`}
            >
              {role}
            </button>
          ))}
        </div>

        {hasActiveFilters && (
          <button
            type="button"
            onClick={clearFilters}
            className="text-xs font-semibold text-primary hover:underline"
          >
            Clear all filters
          </button>
        )}
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 flex-wrap items-center gap-2">
          <div className="relative w-full sm:max-w-xs">
            <Search
              size={14}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
            />
            <Input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search bundles by name..."
              aria-label="Search module bundles"
              className="h-9 pl-8 text-xs"
            />
          </div>

          <Select
            aria-label="Filter bundles by module"
            value={moduleFilter}
            onChange={(e) => setModuleFilter(e.target.value)}
            className="h-9 w-full text-xs sm:w-48"
          >
            <option value="all">All modules</option>
            {moduleOptions.map((mod) => (
              <option key={mod.code} value={mod.code}>
                {mod.display_name}
              </option>
            ))}
          </Select>

          <div className="flex items-center gap-1 rounded-control border border-border bg-surface p-1">
            {(['all', 'active', 'inactive'] as const).map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
                className={`rounded px-2.5 py-1 text-xs font-semibold capitalize transition-colors ${
                  statusFilter === status
                    ? 'bg-primary text-primary-foreground shadow-sm'
                    : 'text-muted hover:text-foreground'
                }`}
              >
                {status}
              </button>
            ))}
          </div>
        </div>

        {canEdit && (
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" size="sm" onClick={openCreateModal}>
              <Plus size={14} className="mr-1.5" />
              Create Bundle
            </Button>
          </div>
        )}
      </div>

      {apiState !== 'ready' || filteredBundles.length === 0 ? (
        <Card>
          {apiState === 'loading' ? (
            <AsyncState state="loading" />
          ) : apiState === 'forbidden' ? (
            <AsyncState state="forbidden" rightCode="platform.catalog.view" />
          ) : apiState === 'error' ? (
            <AsyncState
              state="error"
              title="Could not load module bundles"
              description={loadError ?? undefined}
              onRetry={() => void loadBundles()}
            />
          ) : (
            <AsyncState
              state="empty"
              title="No module bundles found"
              description="Adjust your role, module, status, or search filters, or create a new bundle."
            />
          )}
        </Card>
      ) : (
        <div className="space-y-3">
          <div className="flex items-center justify-between text-xs text-muted">
            <span>
              Showing {filteredBundles.length} of {total} bundle{total === 1 ? '' : 's'}
            </span>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {filteredBundles.map((bundle) => {
              const actors = resolveActorsForModules(
                bundle.modules.map((m) => m.code),
                catalogModules,
              )
              const rightsCount =
                catalogModules.length > 0
                  ? countBundleRights(
                      bundle.modules.map((m) => m.code),
                      catalogModules,
                    )
                  : null

              return (
                <Card key={bundle.id} className="flex h-full flex-col justify-between gap-4">
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="truncate text-base font-semibold text-foreground-strong">
                          {bundle.name}
                        </h3>
                        <p className="mt-1 line-clamp-2 text-xs text-muted">
                          {bundle.description || 'No description provided.'}
                        </p>
                      </div>
                      <StatusPill tone={bundle.is_active ? 'active' : 'neutral'}>
                        {bundle.is_active ? 'Active' : 'Inactive'}
                      </StatusPill>
                    </div>

                    <div className="rounded-md border border-border bg-surface p-3 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-foreground-strong">
                          {bundle.modules.length} module{bundle.modules.length === 1 ? '' : 's'}
                          {rightsCount !== null && (
                            <span className="ml-1.5 font-medium text-primary">
                              · {rightsCount} rights
                            </span>
                          )}
                        </span>
                        <span className="text-[11px] text-muted">
                          Updated {formatDate(bundle.updated_at)}
                        </span>
                      </div>

                      {bundle.modules.length > 0 ? (
                        <div className="flex flex-wrap gap-1.5">
                          {bundle.modules.slice(0, 5).map((m) => (
                            <span
                              key={m.code}
                              className="rounded-md border border-border bg-card px-2 py-0.5 text-[11px] font-medium text-foreground"
                            >
                              {formatModuleTitle(m.display_name)}
                            </span>
                          ))}
                          {bundle.modules.length > 5 && (
                            <span className="self-center text-[11px] font-medium text-muted">
                              +{bundle.modules.length - 5} more
                            </span>
                          )}
                        </div>
                      ) : (
                        <p className="text-xs text-muted">No modules included</p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="mr-1 text-[11px] font-semibold uppercase tracking-wide text-muted">
                        Actors:
                      </span>
                      {actors.length === 0 ? (
                        <span className="text-xs text-muted">—</span>
                      ) : (
                        actors.map((actor) => (
                          <span
                            key={actor}
                            className="whitespace-nowrap rounded-full border border-primary/25 bg-primary-soft/30 px-2.5 py-0.5 text-[11px] font-medium text-primary-dark"
                          >
                            {actor}
                          </span>
                        ))
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => void handleInspectBundle(bundle)}
                      title="Inspect bundle"
                    >
                      <Eye size={13} className="mr-1.5" />
                      View
                    </Button>

                    {canEdit && (
                      <div className="flex flex-wrap items-center gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => openEditModal(bundle)}
                          title="Edit bundle"
                        >
                          <Pencil size={13} className="mr-1.5" />
                          Edit
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setCopyTarget(bundle)
                            setCopyName(`${bundle.name} Copy`)
                            setCopyError(null)
                          }}
                          title="Copy bundle"
                        >
                          <Copy size={13} className="mr-1.5" />
                          Copy
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={togglingId === bundle.id}
                          onClick={() => void handleToggleActive(bundle)}
                        >
                          <Power size={13} className="mr-1.5" />
                          {bundle.is_active ? 'Deactivate' : 'Activate'}
                        </Button>
                      </div>
                    )}
                  </div>
                </Card>
              )
            })}
          </div>
        </div>
      )}

      {/* Bundle Detail Dialog (GET /module-bundles/{bundle_id}) */}
      <Dialog
        open={Boolean(detailBundle)}
        onClose={() => setDetailBundle(null)}
        title={detailBundle ? detailBundle.name : 'Bundle details'}
        className="max-w-lg"
      >
        {detailBundle && (
          <div className="space-y-4 text-sm">
            {detailLoading && (
              <p className="text-xs text-muted">Loading latest bundle details...</p>
            )}
            <div className="space-y-2 rounded-md border border-border bg-surface p-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-foreground-strong">{detailBundle.name}</span>
                <StatusPill tone={detailBundle.is_active ? 'active' : 'neutral'}>
                  {detailBundle.is_active ? 'Active' : 'Inactive'}
                </StatusPill>
              </div>
              <p className="text-xs text-muted">
                {detailBundle.description || 'No description provided.'}
              </p>
            </div>
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">
                Actors with access
              </p>
              <div className="flex flex-wrap gap-1.5">
                {resolveActorsForModules(
                  detailBundle.modules.map((m) => m.code),
                  catalogModules,
                ).map((actor) => (
                  <span
                    key={actor}
                    className="rounded-full border border-primary/25 bg-primary-soft/30 px-2.5 py-0.5 text-xs font-semibold text-primary-dark"
                  >
                    {actor}
                  </span>
                ))}
              </div>
            </div>
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">
                Included modules ({detailBundle.modules.length})
              </p>
              <div className="space-y-1.5">
                {detailBundle.modules.map((m) => {
                  const moduleActors = resolveActorsForModule(m.code, catalogModules)
                  return (
                    <div
                      key={m.code}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border bg-card px-2.5 py-1.5 text-xs"
                    >
                      <span className="font-medium text-foreground">
                        {formatModuleTitle(m.display_name)}
                      </span>
                      <span className="text-[11px] text-muted">
                        {moduleActors.join(', ')}
                      </span>
                    </div>
                  )
                })}
              </div>
            </div>
            <div className="flex justify-end">
              <Button variant="outline" onClick={() => setDetailBundle(null)}>
                Close
              </Button>
            </div>
          </div>
        )}
      </Dialog>

      {/* Create / Edit Bundle Dialog */}
      <Dialog
        open={editorOpen && canEdit}
        onClose={() => !savingForm && setEditorOpen(false)}
        title={editingBundle ? `Edit bundle: ${editingBundle.name}` : 'Create module bundle'}
        description="Choose which modules this plan unlocks. Roles and right counts update automatically."
        className="max-w-3xl"
      >
        <form onSubmit={(e) => void handleSaveBundle(e)} className="space-y-4">
          {formError && <Alert variant="error">{formError}</Alert>}
          <div className="grid gap-3 sm:grid-cols-2">
            <FormField label="Bundle name *" htmlFor="mb-name">
              <Input
                id="mb-name"
                value={formName}
                onChange={(e) => setFormName(e.target.value)}
                placeholder="e.g. Science Pro Suite"
                minLength={2}
                maxLength={80}
                required
              />
            </FormField>
            <FormField label="Description" htmlFor="mb-desc">
              <Input
                id="mb-desc"
                value={formDescription}
                onChange={(e) => setFormDescription(e.target.value)}
                placeholder="Optional summary of who this plan is for..."
                maxLength={500}
              />
            </FormField>
          </div>

          <div className="space-y-3 rounded-lg border border-border bg-surface p-3.5">
            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-xs font-semibold text-foreground-strong">
                  Tick modules to include ({formModules.length} of {moduleOptions.length} selected)
                </p>
                <p className="text-[11px] text-muted">
                  Filter by role or search to quickly find modules.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => setFormModules(moduleOptions.map((m) => m.code))}
                  className="font-semibold text-primary hover:underline"
                >
                  Select all
                </button>
                <span className="text-border">·</span>
                <button
                  type="button"
                  onClick={() =>
                    setFormModules(
                      moduleOptions.filter((m) => m.category === 'Subjects').map((m) => m.code),
                    )
                  }
                  className="font-medium text-muted hover:text-foreground hover:underline"
                >
                  Subjects only
                </button>
                <span className="text-border">·</span>
                <button
                  type="button"
                  onClick={() => setFormModules([])}
                  className="font-medium text-muted hover:text-foreground hover:underline"
                >
                  Clear
                </button>
              </div>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div className="relative flex-1 sm:max-w-xs">
                <Search
                  size={13}
                  className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-muted"
                />
                <Input
                  type="search"
                  value={editorSearch}
                  onChange={(e) => setEditorSearch(e.target.value)}
                  placeholder="Find module..."
                  aria-label="Filter modules in bundle editor"
                  className="h-8 pl-8 text-xs"
                />
              </div>

              <div className="flex flex-wrap items-center gap-1">
                <button
                  type="button"
                  onClick={() => setEditorRoleFilter('all')}
                  className={`rounded-full border px-2 py-0.5 text-[11px] font-medium transition-colors ${
                    editorRoleFilter === 'all'
                      ? 'border-primary bg-primary text-primary-foreground'
                      : 'border-border bg-card text-muted hover:text-foreground'
                  }`}
                >
                  All roles
                </button>
                {ACTOR_DISPLAY_ORDER.map((role) => (
                  <button
                    key={role}
                    type="button"
                    onClick={() => setEditorRoleFilter(role)}
                    className={`rounded-full border px-2 py-0.5 text-[11px] font-medium transition-colors ${
                      editorRoleFilter === role
                        ? 'border-primary bg-primary text-primary-foreground'
                        : 'border-border bg-card text-muted hover:text-foreground'
                    }`}
                  >
                    {role}
                  </button>
                ))}
              </div>
            </div>

            <div className="max-h-72 space-y-4 overflow-y-auto pr-1">
              {groupedEditorModules.length === 0 ? (
                <p className="py-6 text-center text-xs text-muted">
                  No modules match your search or role filter.
                </p>
              ) : (
                groupedEditorModules.map((group) => (
                  <div key={group.id} className="space-y-2">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">
                      {group.label}
                    </p>
                    <div className="grid gap-2 sm:grid-cols-2">
                      {group.items.map((mod) => {
                        const checked = formModules.includes(mod.code)
                        return (
                          <label
                            key={mod.code}
                            className={`flex cursor-pointer items-start gap-2.5 rounded-md border p-2.5 transition-colors ${
                              checked
                                ? 'border-primary/50 bg-primary-soft/20 shadow-xs'
                                : 'border-border bg-card hover:border-primary/30'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleModuleCode(mod.code)}
                              className="mt-0.5 h-4 w-4 rounded border-border accent-primary focus:ring-2 focus:ring-primary/30"
                            />
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-2">
                                <span className="truncate text-xs font-semibold text-foreground-strong">
                                  {mod.display_name}
                                </span>
                                {mod.rightsCount > 0 && (
                                  <span className="shrink-0 rounded bg-surface px-1.5 py-0.5 font-mono text-[10px] text-muted">
                                    {mod.rightsCount} rights
                                  </span>
                                )}
                              </div>
                              <div className="mt-1.5 flex flex-wrap gap-1">
                                {mod.actors.map((actor) => (
                                  <span
                                    key={actor}
                                    className="rounded-full border border-border bg-surface px-1.5 py-0.5 text-[10px] font-medium text-muted"
                                  >
                                    {actor}
                                  </span>
                                ))}
                              </div>
                            </div>
                          </label>
                        )
                      })}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="flex flex-col gap-2 rounded-md border border-border bg-card px-3.5 py-2.5 text-xs sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-semibold text-foreground-strong">
                {formModules.length === 0
                  ? 'Select at least 1 module above'
                  : `${formModules.length} module${formModules.length === 1 ? '' : 's'} · ${countBundleRights(formModules, catalogModules)} total rights`}
              </p>
              <p className="text-[11px] text-muted">Roles receiving access with this bundle:</p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {formModules.length === 0 ? (
                <span className="text-[11px] text-muted">None selected</span>
              ) : (
                resolveActorsForModules(formModules, catalogModules).map((actor) => (
                  <span
                    key={actor}
                    className="rounded-full border border-primary/25 bg-primary-soft/30 px-2.5 py-0.5 text-[11px] font-semibold text-primary-dark"
                  >
                    {actor}
                  </span>
                ))
              )}
            </div>
          </div>

          <div className="flex justify-end gap-2 border-t border-border pt-3">
            <Button
              type="button"
              variant="outline"
              onClick={() => setEditorOpen(false)}
              disabled={savingForm}
            >
              Cancel
            </Button>
            <Button type="submit" loading={savingForm}>
              {editingBundle ? 'Save bundle' : 'Create bundle'}
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Copy Bundle Dialog */}
      <Dialog
        open={Boolean(copyTarget) && canEdit}
        onClose={() => !copying && setCopyTarget(null)}
        title={copyTarget ? `Copy "${copyTarget.name}"` : 'Copy bundle'}
        className="max-w-md"
      >
        <form onSubmit={(e) => void handleCopyBundle(e)} className="space-y-4">
          {copyError && <Alert variant="error">{copyError}</Alert>}
          <FormField label="New bundle name *" htmlFor="mb-copy-name">
            <Input
              id="mb-copy-name"
              value={copyName}
              onChange={(e) => setCopyName(e.target.value)}
              minLength={2}
              maxLength={80}
              required
            />
          </FormField>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setCopyTarget(null)}
              disabled={copying}
            >
              Cancel
            </Button>
            <Button type="submit" loading={copying}>
              Copy bundle
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  )
}
