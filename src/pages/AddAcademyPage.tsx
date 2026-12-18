import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { CheckCircle2 } from 'lucide-react'
import { AppLayout } from '@/layouts/AppLayout'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Checkbox } from '@/components/ui/Checkbox'
import { Dialog } from '@/components/ui/Dialog'
import { FormField } from '@/components/ui/FormField'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { SectionHeader, WorkspaceHeader } from '@/components/dashboard/DashboardPrimitives'
import { useAuth } from '@/contexts/useAuth'
import { getErrorMessage, getFieldErrors } from '@/lib/axios'
import { ROUTES } from '@/lib/constants'
import {
  isValidIndianMobile,
  MOBILE_FORMAT_ERROR,
  MOBILE_FORMAT_HINT,
  normalizeIndianMobile,
} from '@/lib/mobile'
import { academyWorkspaceService } from '@/services/academy-workspace.service'
import { catalogService } from '@/services/catalog.service'
import { organizationService } from '@/services/organization.service'
import type { ModuleOut } from '@/types/catalog'
import { isValidOrgSlug, ORG_TYPES, type OrgType } from '@/types/organization'

function toSlug(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

export function AddAcademyPage() {
  const { user } = useAuth()
  const navigate = useNavigate()

  const [catalogModules, setCatalogModules] = useState<ModuleOut[]>([])
  const [selectedModules, setSelectedModules] = useState<string[]>([
    'polity',
    'tests',
    'material',
    'users',
    'roles',
    'batches',
  ])
  const [slugTouched, setSlugTouched] = useState(false)
  const [form, setForm] = useState<{
    name: string
    slug: string
    org_type: OrgType
    admin_name: string
    admin_email: string
    admin_password: string
    admin_mobile: string
    admin_employee_id: string
  }>({
    name: '',
    slug: '',
    org_type: 'coaching',
    admin_name: '',
    admin_email: '',
    admin_password: '',
    admin_mobile: '',
    admin_employee_id: '',
  })
  const [submitting, setSubmitting] = useState(false)
  const [reviewOpen, setReviewOpen] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})

  useEffect(() => {
    void catalogService.listModules().then(setCatalogModules).catch(() => setCatalogModules([]))
  }, [])

  function toggleModule(code: string) {
    setSelectedModules((prev) =>
      prev.includes(code) ? prev.filter((item) => item !== code) : [...prev, code],
    )
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    setFieldErrors({})

    const name = form.name.trim()
    const slug = form.slug.trim()
    const email = form.admin_email.trim()

    if (!name || !slug || !email || !form.admin_password.trim()) {
      setError('Academy name, slug, admin email, and temporary password are required.')
      return
    }
    if (!isValidOrgSlug(slug)) {
      setFieldErrors({ slug: 'Use lowercase letters, numbers, and single hyphens only.' })
      return
    }
    if (!isValidIndianMobile(form.admin_mobile)) {
      setFieldErrors({ mobile: MOBILE_FORMAT_ERROR })
      return
    }

    setReviewOpen(true)
  }

  async function confirmProvisionAcademy() {
    setError(null)
    setFieldErrors({})

    const name = form.name.trim()
    const slug = form.slug.trim()
    const email = form.admin_email.trim()

    setSubmitting(true)
    try {
      const created = await organizationService.createOrg({
        name,
        slug,
        org_type: form.org_type,
        org_admin: {
          display_name: form.admin_name.trim() || `${name} Admin`,
          email,
          password: form.admin_password,
          mobile: normalizeIndianMobile(form.admin_mobile),
          employee_id: form.admin_employee_id.trim() || null,
        },
      })

      if (selectedModules.length > 0) {
        try {
          await organizationService.replaceCeiling(created.id, {
            expected_revision: created.ceiling_revision,
            modules: selectedModules,
          })
        } catch {
          // Academy was already created; ceiling can still be adjusted from Academies
        }
      }

      academyWorkspaceService.saveQuota({
        orgId: created.id,
        orgName: created.name,
        maxStudents: 500,
        usedStudents: 0,
        maxFaculty: 20,
        usedFaculty: 1,
        monthlyExams: 50,
        usedExams: 0,
        storageGb: 50,
        usedStorageGb: 1,
        maxCustomModules: 10,
      })

      academyWorkspaceService.logActivity({
        actor: user?.full_name || 'Super Admin',
        role: 'Super Admin',
        action: `Provisioned academy (${selectedModules.length} modules)`,
        target: created.name,
        category: 'organization',
      })

      setReviewOpen(false)
      navigate(ROUTES.PLATFORM)
    } catch (err) {
      setReviewOpen(false)
      setFieldErrors(getFieldErrors(err))
      setError(getErrorMessage(err, 'Failed to create academy.'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AppLayout>
      <div className="mx-auto max-w-4xl space-y-6">
        <WorkspaceHeader
          initials="AA"
          title="Add Academy"
          subtitle="Provision a new client academy, its initial Organization Admin, and its starting enabled modules."
        />

        {error && <Alert variant="error">{error}</Alert>}

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-6">
          <Card className="space-y-4">
            <SectionHeader title="Academy details" />
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField label="Academy name *" htmlFor="add-ac-name" error={fieldErrors.name}>
                <Input
                  id="add-ac-name"
                  placeholder="e.g. Chanakya IAS Academy"
                  value={form.name}
                  onChange={(e) => {
                    const nextName = e.target.value
                    setForm((p) => ({
                      ...p,
                      name: nextName,
                      slug: slugTouched ? p.slug : toSlug(nextName),
                    }))
                  }}
                  required
                />
              </FormField>

              <FormField label="Slug *" htmlFor="add-ac-slug" error={fieldErrors.slug}>
                <Input
                  id="add-ac-slug"
                  className="font-mono"
                  placeholder="chanakya-ias-academy"
                  value={form.slug}
                  onChange={(e) => {
                    setSlugTouched(true)
                    setForm((p) => ({ ...p, slug: e.target.value }))
                  }}
                  required
                />
              </FormField>

              <FormField label="Academy type" htmlFor="add-ac-type">
                <Select
                  id="add-ac-type"
                  value={form.org_type}
                  onChange={(e) => setForm((p) => ({ ...p, org_type: e.target.value as OrgType }))}
                >
                  {ORG_TYPES.map((t) => (
                    <option key={t.value} value={t.value}>
                      {t.label}
                    </option>
                  ))}
                </Select>
              </FormField>
            </div>
          </Card>

          <Card className="space-y-4">
            <SectionHeader
              title="Initial Organization Admin"
              description="Temporary credentials issued for the academy's first administrator."
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField label="Admin full name" htmlFor="add-adm-name">
                <Input
                  id="add-adm-name"
                  placeholder="e.g. Vikram Mehta"
                  value={form.admin_name}
                  onChange={(e) => setForm((p) => ({ ...p, admin_name: e.target.value }))}
                />
              </FormField>
              <FormField
                label="Admin email *"
                htmlFor="add-adm-email"
                error={fieldErrors['org_admin.email'] ?? fieldErrors.email}
              >
                <Input
                  id="add-adm-email"
                  type="email"
                  placeholder="admin@chanakya.edu"
                  value={form.admin_email}
                  onChange={(e) => setForm((p) => ({ ...p, admin_email: e.target.value }))}
                  required
                />
              </FormField>
              <FormField
                label="Temporary password *"
                htmlFor="add-adm-pass"
                error={fieldErrors['org_admin.password'] ?? fieldErrors.password}
              >
                <Input
                  id="add-adm-pass"
                  type="password"
                  placeholder="Min. 8 characters"
                  value={form.admin_password}
                  onChange={(e) => setForm((p) => ({ ...p, admin_password: e.target.value }))}
                  required
                />
              </FormField>
              <FormField
                label="Mobile (optional)"
                htmlFor="add-adm-mobile"
                error={fieldErrors['org_admin.mobile'] ?? fieldErrors.mobile}
                hint={MOBILE_FORMAT_HINT}
              >
                <Input
                  id="add-adm-mobile"
                  type="tel"
                  placeholder="+91 98100 10001"
                  value={form.admin_mobile}
                  onChange={(e) => {
                    const val = e.target.value
                    setForm((p) => ({ ...p, admin_mobile: val }))
                    if (fieldErrors.mobile || fieldErrors['org_admin.mobile']) {
                      setFieldErrors((prev) => ({
                        ...prev,
                        mobile: '',
                        'org_admin.mobile': '',
                      }))
                    }
                  }}
                />
              </FormField>
            </div>
          </Card>

          <Card className="space-y-4">
            <SectionHeader
              title="Initial enabled modules"
              description={`Select which modules this academy can assign to roles (${selectedModules.length} selected).`}
            />
            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {catalogModules.map((mod) => {
                const checked = selectedModules.includes(mod.code)
                return (
                  <label
                    key={mod.code}
                    className={`flex cursor-pointer items-start gap-2.5 rounded-md border p-3 transition-colors ${
                      checked ? 'border-primary bg-primary-soft/30' : 'border-border bg-surface'
                    }`}
                  >
                    <Checkbox
                      checked={checked}
                      onChange={() => toggleModule(mod.code)}
                      className="mt-0.5"
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-foreground-strong">{mod.display_name}</p>
                      <p className="text-[11px] capitalize text-muted">{mod.kind} · {mod.code}</p>
                    </div>
                  </label>
                )
              })}
            </div>
          </Card>

          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => navigate(ROUTES.PLATFORM)} disabled={submitting}>
              Cancel
            </Button>
            <Button type="submit" loading={submitting}>
              Provision Academy
            </Button>
          </div>
        </form>
      </div>

      <Dialog
        open={reviewOpen}
        onClose={() => {
          if (!submitting) setReviewOpen(false)
        }}
        title="Review academy details before provisioning"
        description="Recheck the academy, primary administrator, and initial enabled modules below."
        className="max-w-2xl"
      >
        <div className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-lg border border-border bg-surface p-4 space-y-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-primary">
                Academy Profile
              </p>
              <dl className="space-y-2.5">
                <div>
                  <dt className="text-xs font-medium text-muted">Academy name</dt>
                  <dd className="mt-0.5 text-base font-semibold text-foreground-strong">
                    {form.name.trim()}
                  </dd>
                </div>
                <div className="flex flex-wrap gap-6">
                  <div>
                    <dt className="text-xs font-medium text-muted">URL slug</dt>
                    <dd className="mt-0.5 font-mono text-sm font-medium text-foreground">
                      {form.slug.trim()}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs font-medium text-muted">Type</dt>
                    <dd className="mt-0.5 inline-flex rounded-full border border-primary/25 bg-primary-soft/30 px-2.5 py-0.5 text-xs font-semibold capitalize text-primary-dark">
                      {form.org_type}
                    </dd>
                  </div>
                </div>
              </dl>
            </div>

            <div className="rounded-lg border border-border bg-surface p-4 space-y-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-primary">
                Primary Administrator
              </p>
              <dl className="space-y-2.5">
                <div>
                  <dt className="text-xs font-medium text-muted">Display name</dt>
                  <dd className="mt-0.5 text-base font-semibold text-foreground-strong">
                    {form.admin_name.trim() || `${form.name.trim()} Admin`}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-muted">Email address</dt>
                  <dd className="mt-0.5 break-all text-sm font-medium text-foreground">
                    {form.admin_email.trim()}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-muted">Mobile number</dt>
                  <dd className="mt-0.5 text-sm text-foreground">
                    {normalizeIndianMobile(form.admin_mobile) || 'Not provided'}
                  </dd>
                </div>
              </dl>
            </div>
          </div>

          <div className="rounded-lg border border-border bg-surface p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-primary">
              Initial Enabled Modules ({selectedModules.length})
            </p>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {selectedModules.length === 0 ? (
                <span className="text-sm text-muted">No initial modules selected</span>
              ) : (
                selectedModules.map((code) => {
                  const modName =
                    catalogModules.find((m) => m.code === code)?.display_name ?? code
                  return (
                    <span
                      key={code}
                      className="rounded-full border border-primary/25 bg-card px-3 py-1 text-sm font-medium text-foreground-strong"
                    >
                      {modName}
                    </span>
                  )
                })
              )}
            </div>
          </div>

          <div className="flex flex-wrap justify-end gap-3 border-t border-border pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => setReviewOpen(false)}
              disabled={submitting}
              className="px-4 py-2 text-sm"
            >
              Back to edit
            </Button>
            <Button
              type="button"
              onClick={() => void confirmProvisionAcademy()}
              loading={submitting}
              className="px-5 py-2 text-sm"
            >
              <CheckCircle2 size={16} className="mr-1.5" />
              Verify &amp; provision academy
            </Button>
          </div>
        </div>
      </Dialog>
    </AppLayout>
  )
}