import { useEffect, useState } from 'react'
import { ArrowLeft, Building2, ShieldCheck, Users } from 'lucide-react'
import { Link } from 'react-router-dom'
import { ROUTES } from '@/lib/constants'
import { useAuth } from '@/contexts/useAuth'
import {
  canManagePlatformCeilings,
  resolveCeilingState,
  RIGHTS,
} from '@/lib/rights'
import { CeilingNotice } from '@/components/ui/CeilingNotice'
import { extractOrganizationId, orgService } from '@/services/org.service'
import type { ModuleRecord, OrganizationCeiling, OrganizationRecord } from '@/types/org'
import { AppLayout } from '@/layouts/AppLayout'
import { AsyncState } from '@/components/ui/AsyncState'
import { getApiState } from '@/lib/api-state'

export function OrgAdminPage() {
  const { user, hasRight } = useAuth()
  const rights = user?.rights ?? []
  const subjects = user?.subjects ?? []
  const orgId = extractOrganizationId(user?.organization)
  const isPlatformCaller = canManagePlatformCeilings(rights, user?.access)

  const [organization, setOrganization] = useState<OrganizationRecord | null>(null)
  const [ceiling, setCeiling] = useState<OrganizationCeiling | null>(null)
  const [modulesResponse, setModulesResponse] = useState<ModuleRecord[]>([])
  const [apiState, setApiState] = useState<'empty' | 'forbidden'>('empty')

  useEffect(() => {
    let active = true

    orgService
      .listModules()
      .then((modules) => {
        if (active) setModulesResponse(modules)
      })
      .catch((err) => {
        if (active && getApiState(err) === 'forbidden') setApiState('forbidden')
      })

    if (orgId) {
      orgService
        .getOrganization(orgId)
        .then((org) => {
          if (active) setOrganization(org)
        })
        .catch((err) => {
          if (active && getApiState(err) === 'forbidden') setApiState('forbidden')
        })

      // `/orgs/{org_id}/modules` requires platform rights; Org Admins receive `403 right_denied`
      // and instead rely on `/modules/` (ceiling-visible modules) + `/auth/me` rights/subjects.
      if (isPlatformCaller) {
        orgService
          .getOrganizationCeiling(orgId)
          .then((orgCeiling) => {
            if (active) setCeiling(orgCeiling)
          })
          .catch((err) => {
            if (active && getApiState(err) === 'forbidden') setApiState('forbidden')
          })
      }
    }

    return () => {
      active = false
    }
  }, [orgId, isPlatformCaller])

  const { tier, grantedCount } = resolveCeilingState({
    rights,
    subjects,
    ceilingModules: ceiling?.modules,
    visibleModules: isPlatformCaller ? undefined : modulesResponse,
    fullCatalogModules: isPlatformCaller ? modulesResponse : undefined,
  })

  const orgTitle =
    organization?.name ??
    (typeof user?.organization?.name === 'string'
      ? user.organization.name
      : 'Org administration')

  return (
    <AppLayout>
    {apiState === 'forbidden' ? <AsyncState state="forbidden" /> : (
    <div className="min-h-full bg-surface px-page py-section text-foreground">
      <div className="mx-auto max-w-6xl">
        <Link
          to={ROUTES.WORKSPACE}
          className="inline-flex items-center gap-2 text-body-sm font-semibold text-primary hover:text-primary-dark"
        >
          <ArrowLeft size={16} aria-hidden="true" />
          Back to workspace
        </Link>

        <header className="mt-8 rounded-card border border-border bg-surface-elevated p-card">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-eyebrow font-bold uppercase tracking-wider text-primary">
              Organization workspace
            </p>
            {ceiling && (
              <span className="rounded-full bg-primary-soft px-2.5 py-0.5 text-caption font-semibold text-primary-dark">
                Ceiling revision {ceiling.revision}
              </span>
            )}
          </div>
          <h1 className="mt-2 font-display text-display font-light tracking-tight text-foreground-strong">
            {orgTitle}
          </h1>
          <p className="mt-3 max-w-3xl text-body text-muted">
            Manage roles, rights, users, departments, and batches within the organization ceiling defined by the platform.
          </p>
        </header>

        {tier !== 'full' && (
          <div className="mt-8">
            <CeilingNotice
              rights={rights}
              subjects={subjects}
              screenTitle="Organization Administration"
              showModuleBreakdown={tier === 'limited'}
              ceilingModules={ceiling?.modules}
              visibleModules={isPlatformCaller ? undefined : modulesResponse}
              fullCatalogModules={isPlatformCaller ? modulesResponse : undefined}
            />
          </div>
        )}

        {tier !== 'empty' && (
          <>
            <section className="mt-8 grid gap-4 md:grid-cols-4">
              <StatCard label="Granted Modules" value={String(grantedCount)} />
              {hasRight(RIGHTS.BATCHES_VIEW) && <StatCard label="Batches" value="Available" />}
              {hasRight(RIGHTS.USERS_VIEW) && <StatCard label="People" value="Available" />}
            </section>

            <section className="mt-8 grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
              <article className="rounded-card border border-border bg-surface-elevated p-card">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-eyebrow font-bold uppercase tracking-wider text-muted">
                      Access model
                    </p>
                    <h2 className="mt-1 font-display text-heading-md text-foreground-strong">
                      Roles and rights ceiling
                    </h2>
                  </div>
                  <span className="rounded-full bg-primary-soft px-3 py-1 text-caption font-semibold text-primary-dark">
                    {grantedCount} granted
                  </span>
                </div>

                <p className="mt-5 text-sm text-muted">Roles can use only the modules granted by the organization ceiling.</p>
              </article>

              <article className="rounded-card border border-border bg-surface-elevated p-card">
                <p className="text-eyebrow font-bold uppercase tracking-wider text-muted">
                  Org health
                </p>
                <h2 className="mt-1 font-display text-heading-md text-foreground-strong">
                  Quick controls
                </h2>
                <div className="mt-5 space-y-3">
                  {hasRight(RIGHTS.BATCHES_VIEW) && (
                    <ControlRow icon={Building2} label="Batches & Departments" detail="Active cohorts within ceiling" />
                  )}
                  {hasRight(RIGHTS.USERS_VIEW) && (
                    <ControlRow icon={Users} label="User assignments" detail="Manage staff and learners" />
                  )}
                  {hasRight(RIGHTS.ROLES_VIEW) && (
                    <ControlRow icon={ShieldCheck} label="Role definitions" detail="Edit role rights within ceiling" />
                  )}
                </div>
              </article>
            </section>

          </>
        )}
      </div>
    </div>
    )}
    </AppLayout>
  )
}

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-card border border-border bg-surface-elevated p-card">
      <p className="text-eyebrow font-bold uppercase tracking-wider text-muted">{label}</p>
      <p className="mt-2 font-display text-heading-lg text-foreground-strong">{value}</p>
    </div>
  )
}

function ControlRow({
  icon: Icon,
  label,
  detail,
}: {
  icon: typeof Building2
  label: string
  detail: string
}) {
  return (
    <div className="flex items-center gap-3 rounded-control border border-border bg-surface p-3">
      <span className="grid size-8 place-items-center rounded-control bg-primary-soft text-primary-dark">
        <Icon size={16} aria-hidden="true" />
      </span>
      <div>
        <p className="text-body-sm font-semibold text-foreground-strong">{label}</p>
        <p className="text-caption text-muted">{detail}</p>
      </div>
    </div>
  )
}
