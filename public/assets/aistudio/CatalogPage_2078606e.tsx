import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { AppLayout } from '@/layouts/AppLayout'
import { Alert } from '@/components/ui/Alert'
import { AsyncState } from '@/components/ui/AsyncState'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Dialog } from '@/components/ui/Dialog'
import { FormField } from '@/components/ui/FormField'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { WorkspaceHeader } from '@/components/dashboard/DashboardPrimitives'
import { useAuth } from '@/contexts/useAuth'
import { getApiState } from '@/lib/api-state'
import { getErrorMessage } from '@/lib/axios'
import { academyWorkspaceService } from '@/services/academy-workspace.service'
import { catalogService } from '@/services/catalog.service'
import type { ModuleOut } from '@/types/catalog'

export function CatalogPage() {
  const { user, access } = useAuth()
  const canEditCatalog = access.heftin_admin

  const [modules, setModules] = useState<ModuleOut[]>([])
  const [search, setSearch] = useState('')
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
  const [newModDesc, setNewModDesc] = useState('')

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

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase()
    return modules.filter(
      (module) =>
        !query ||
        `${module.code} ${module.display_name} ${module.description ?? ''}`
          .toLowerCase()
          .includes(query),
    )
  }, [modules, search])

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

    const created: ModuleOut = {
      code,
      display_name: newModName.trim(),
      kind: newModKind,
      description: newModDesc.trim() || null,
      subject_bound: newModKind === 'subject',
      sort_order: modules.length + 1,
      is_active: true,
      levels: [
        { code: 'view', display_name: 'Viewer', rank: 1, audience: 'staff', adds: [{ code: `${code}.view`, display_name: `View ${newModName.trim()}` }] },
        { code: 'manage', display_name: 'Manager', rank: 2, audience: 'staff', adds: [{ code: `${code}.manage`, display_name: `Manage ${newModName.trim()}` }] },
      ],
    }
    setModules(academyWorkspaceService.saveCustomCatalog([created, ...modules]))
    setAddModOpen(false)
    setNewModCode('')
    setNewModName('')
    setNewModDesc('')
    setNotice(`Module "${created.display_name}" added to catalog.`)
  }

  return (
    <AppLayout>
      <div className="mx-auto max-w-6xl space-y-6">
        <WorkspaceHeader
          initials="RC"
          title="Rights Catalog"
          subtitle="Modules, access levels, and editable rights assigned across Heftin Academy."
          meta={[
            { label: 'Modules', value: modules.length },
            { label: 'Subjects', value: modules.filter((m) => m.kind === 'subject').length },
            { label: 'Capabilities', value: modules.filter((m) => m.kind !== 'subject').length },
          ]}
          actions={
            canEditCatalog ? (
              <Button size="sm" onClick={() => setAddModOpen(true)}>
                <Plus size={14} className="mr-1.5" />
                Add Module
              </Button>
            ) : null
          }
        />

        {notice && <Alert variant="success">{notice}</Alert>}

        <Input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search modules or rights..."
          aria-label="Search modules"
          className="max-w-md"
        />

        {state === 'loading' && <AsyncState state="loading" />}
        {state === 'forbidden' && <AsyncState state="forbidden" />}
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
          <AsyncState state="empty" description="No modules match your search." />
        )}

        {filtered.length > 0 && (
          <div className="grid gap-4 md:grid-cols-2">
            {filtered.map((module) => (
              <Card key={module.code} className="space-y-4">
                <div>
                  <div className="flex items-center justify-between gap-3">
                    <h2 className="text-base font-semibold text-foreground-strong">
                      {module.display_name}
                    </h2>
                    <span className="rounded-full border border-border px-2.5 py-0.5 text-xs capitalize text-muted">
                      {module.kind}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-muted">{module.description ?? module.code}</p>
                </div>

                <div className="space-y-3">
                  {[...(module.levels ?? [])]
                    .sort((a, b) => a.rank - b.rank)
                    .map((level) => (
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
                          {level.adds.map((right) => (
                            <span
                              key={right.code}
                              className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-2.5 py-1 text-xs text-foreground"
                              title={right.code}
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
                          ))}
                        </div>
                      </div>
                    ))}
                </div>
              </Card>
            ))}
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
            <Button variant="outline" onClick={() => setAddRightModal(null)}>Cancel</Button>
            <Button type="submit">Add right</Button>
          </div>
        </form>
      </Dialog>

      <Dialog open={addModOpen} onClose={() => setAddModOpen(false)} title="Add module to catalog">
        <form onSubmit={handleAddModule} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <FormField label="Module name *" htmlFor="nm-name">
              <Input id="nm-name" value={newModName} onChange={(e) => setNewModName(e.target.value)} placeholder="e.g. Geography" required />
            </FormField>
            <FormField label="Module code *" htmlFor="nm-code">
              <Input id="nm-code" className="font-mono" value={newModCode} onChange={(e) => setNewModCode(e.target.value)} placeholder="geography" required />
            </FormField>
          </div>
          <FormField label="Kind" htmlFor="nm-kind">
            <Select id="nm-kind" value={newModKind} onChange={(e) => setNewModKind(e.target.value as 'subject' | 'capability')}>
              <option value="subject">Subject</option>
              <option value="capability">Capability</option>
            </Select>
          </FormField>
          <FormField label="Description" htmlFor="nm-desc">
            <Input id="nm-desc" value={newModDesc} onChange={(e) => setNewModDesc(e.target.value)} placeholder="Short module description" />
          </FormField>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setAddModOpen(false)}>Cancel</Button>
            <Button type="submit">Add module</Button>
          </div>
        </form>
      </Dialog>
    </AppLayout>
  )
}