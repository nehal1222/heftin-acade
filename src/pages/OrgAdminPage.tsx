import { useEffect, useState } from 'react'
import { ArrowLeft, Building2, ShieldCheck, Users, CreditCard, Gauge } from 'lucide-react'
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
import { planService } from '@/services/plan.service'
import type { ModuleRecord, OrganizationCeiling, OrganizationRecord } from '@/types/org'
import type { FeatureLimits, OrgPlanOut, UsageItem } from '@/types/plans'
import { AppLayout } from '@/layouts/AppLayout'
import { AsyncState } from '@/components/ui/AsyncState'
import { getApiState, type ApiStateKind } from '@/lib/api-state'

const FEATURE_LIMIT_LABELS: Array<{ key: keyof FeatureLimits; label: string; suffix?: string }> = [
  { key: 'max_students', label: 'Maximum students' },
  { key: 'max_staff', label: 'Maximum staff' },
  { key: 'max_active_tests_per_month', label: 'Active tests per month' },
  { key: 'allowed_test_kinds', label: 'Allowed test kinds' },
  { key: 'allowed_exam_families', label: 'Allowed exam families' },
  { key: 'max_proctoring_level', label: 'Maximum proctoring level' },
  { key: 'max_storage_mb', label: 'Storage', suffix: 'MB' },
  { key: 'max_evaluated_answers_per_month', label: 'Evaluated answers per month' },
]

export function OrgAdminPage() {
  const { user, hasRight } = useAuth()
  const rights = user?.rights ?? []
  const subjects = user?.subjects ?? []
  const orgId = extractOrganizationId(user?.organization)
  const isPlatformCaller = canManagePlatformCeilings(rights, user?.access)
  const canViewPlan = hasRight(RIGHTS.ORG_PROFILE_VIEW)

  const [organization, setOrganization] = useState<OrganizationRecord | null>(null)
  const [ceiling, setCeiling] = useState<OrganizationCeiling | null>(null)
  const [modulesResponse, setModulesResponse] = useState<ModuleRecord[]>([])
  const [apiState, setApiState] = useState<'empty' | 'forbidden'>('empty')
  const [orgPlan, setOrgPlan] = useState<OrgPlanOut | null>(null)
  const [planLoading, setPlanLoading] = useState(false)
  const [planApiState, setPlanApiState] = useState<ApiStateKind | null>(null)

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

      if (canViewPlan) {
        setPlanLoading(true)
        setPlanApiState(null)
        planService
          .getOrgPlan(orgId)
          .then((result) => {
            if (active) setOrgPlan(result)
          })
          .catch((err) => {
            if (active) {
              setOrgPlan(null)
              setPlanApiState(getApiState(err))
            }
          })
          .finally(() => {
            if (active) setPlanLoading(false)
          })
      }
    }

    return () => {
      active = false
    }
  }, [orgId, isPlatformCaller, canViewPlan])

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

            {canViewPlan && (
              <section className="mt-8 rounded-card border border-border bg-surface-elevated p-card">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-eyebrow font-bold uppercase tracking-wider text-primary">
                      Subscription overview
                    </p>
                    <h2 className="mt-1 flex items-center gap-2 font-display text-heading-md text-foreground-strong">
                      <CreditCard size={19} aria-hidden="true" />
                      Organization Plan &amp; Usage
                    </h2>
                    <p className="mt-1 text-sm text-muted">
                      Your current plan, feature limits and live consumption.
                    </p>
                  </div>
                  {orgPlan && (
                    <span className="rounded-full bg-primary-soft px-3 py-1 text-caption font-semibold text-primary-dark">
                      {orgPlan.plan.code} · v{orgPlan.plan.version}
                    </span>
                  )}
                </div>

                {planLoading ? (
                  <div className="mt-5 flex items-center gap-2 text-sm text-muted">
                    <span className="size-4 animate-spin rounded-full border-2 border-current border-r-transparent" />
                    Loading plan and usage…
                  </div>
                ) : planApiState ? (
                  <div className="mt-5">
                    <AsyncState state={planApiState} />
                  </div>
                ) : orgPlan ? (
                  <div className="mt-5 space-y-6">
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className="rounded-lg border border-border bg-surface p-4">
                        <p className="text-xs font-semibold uppercase tracking-wide text-muted">Current plan</p>
                        <p className="mt-1 text-lg font-semibold text-foreground-strong">{orgPlan.plan.name}</p>
                        <p className="mt-1 font-mono text-xs text-muted">{orgPlan.plan.code} · Version {orgPlan.plan.version}</p>
                      </div>
                      <div className="rounded-lg border border-border bg-surface p-4">
                        <p className="text-xs font-semibold uppercase tracking-wide text-muted">Subscription ends</p>
                        <p className="mt-1 text-lg font-semibold text-foreground-strong">
                          {orgPlan.ends_at ? formatDate(orgPlan.ends_at) : 'No scheduled end date'}
                        </p>
                      </div>
                    </div>

                    <div>
                      <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-foreground-strong">
                        <ShieldCheck size={16} aria-hidden="true" />
                        Feature limits
                      </h3>
                      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                        {FEATURE_LIMIT_LABELS.map(({ key, label, suffix }) => (
                          <div key={key} className="rounded-lg border border-border bg-surface p-3">
                            <p className="text-xs text-muted">{label}</p>
                            <p className="mt-1 text-sm font-semibold text-foreground-strong">
                              {formatLimit(orgPlan.limits[key], suffix)}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div>
                      <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-foreground-strong">
                        <Gauge size={16} aria-hidden="true" />
                        Usage
                      </h3>
                      {orgPlan.usage.length === 0 ? (
                        <p className="rounded-lg border border-border bg-surface p-4 text-sm text-muted">
                          No usage metrics are available yet.
                        </p>
                      ) : (
                        <div className="grid gap-3 md:grid-cols-2">
                          {orgPlan.usage.map((item) => (
                            <UsageMeter key={`${item.metric}-${item.period}`} item={item} />
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                ) : (
                  <p className="mt-5 rounded-lg border border-border bg-surface p-4 text-sm text-muted">
                    No plan information is currently available for this organization.
                  </p>
                )}
              </section>
            )}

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
                        <p className="text-eyebrow font-bold uppercase tracking-wider text-muted">Access model</p>
                        <h2 className="mt-1 font-display text-heading-md text-foreground-strong">Roles and rights ceiling</h2>
                      </div>
                      <span className="rounded-full bg-primary-soft px-3 py-1 text-caption font-semibold text-primary-dark">
                        {grantedCount} granted
                      </span>
                    </div>
                    <p className="mt-5 text-sm text-muted">Roles can use only the modules granted by the organization ceiling.</p>
                  </article>

                  <article className="rounded-card border border-border bg-surface-elevated p-card">
                    <p className="text-eyebrow font-bold uppercase tracking-wider text-muted">Org health</p>
                    <h2 className="mt-1 font-display text-heading-md text-foreground-strong">Quick controls</h2>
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

function UsageMeter({ item }: { item: UsageItem }) {
  const limit = item.limit
  const unlimited = limit == null
  const percentage = limit == null
    ? 0
    : limit <= 0
      ? item.used > 0 ? 100 : 0
      : Math.min(100, Math.max(0, (item.used / limit) * 100))
  const tone = percentage >= 95
    ? 'bg-red-500'
    : percentage >= 80
      ? 'bg-amber-500'
      : 'bg-emerald-500'

  return (
    <div className="rounded-lg border border-border bg-surface p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-semibold capitalize text-foreground-strong">
            {item.metric.replaceAll('_', ' ')}
          </p>
          <p className="mt-1 text-xs text-muted">Period: {item.period}</p>
        </div>
        <p className="whitespace-nowrap text-sm font-semibold tabular-nums text-foreground-strong">
          {item.used.toLocaleString()} / {limit == null ? 'Unlimited' : limit.toLocaleString()}
        </p>
      </div>
      {!unlimited && (
        <>
          <div
            className="mt-3 h-2 overflow-hidden rounded-full bg-border"
            role="progressbar"
            aria-label={`${item.metric} usage`}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(percentage)}
          >
            <div className={`h-full rounded-full ${tone}`} style={{ width: `${percentage}%` }} />
          </div>
          <p className="mt-1 text-right text-xs text-muted">
            {Math.round(percentage)}% used
          </p>
        </>
      )}
    </div>
  )
}

function formatLimit(value: FeatureLimits[keyof FeatureLimits], suffix?: string) {
  if (value === null || value === undefined) return 'Not specified'
  if (Array.isArray(value)) return value.length ? value.join(', ') : 'None'
  return suffix ? `${value} ${suffix}` : String(value)
}

function formatDate(value: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(date)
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
