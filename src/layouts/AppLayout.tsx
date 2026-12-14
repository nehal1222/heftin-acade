import { useState, type ReactNode } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { KeyRound, LogOut, Menu, RefreshCw, ShieldCheck, X } from 'lucide-react'
import { PasswordReminder } from '@/components/auth/PasswordReminder'
import { AppNavigation } from '@/navigation/AppNavigation'
import { useAuth } from '@/contexts/useAuth'
import { ACADEMY_ROUTES } from '@/lib/academy-routes'
import { ROUTES } from '@/lib/constants'
import {
  DEMO_ROLE_PRESETS,
  developmentAuthService,
  type DemoRoleKey,
} from '@/services/development-auth.service'
import { cn } from '@/lib/utils'

type AppLayoutProps = {
  children: ReactNode
  nav?: ReactNode
  title?: string
}

const PAGE_TITLES: Record<string, string> = {
  [ROUTES.DASHBOARD]: 'Dashboard',
  [ROUTES.PLATFORM]: 'Academies & Ceilings',
  [ROUTES.LEADS]: 'Enquiries & Leads',
  [ROUTES.CATALOG]: 'Modules & Rights Catalog',
  [ROUTES.USERS]: 'Users Directory',
  [ROUTES.ROLES]: 'Roles & Rights',
  [ROUTES.DEPARTMENTS]: 'Departments',
  [ROUTES.BATCHES]: 'Batches & Cohorts',
  [ROUTES.CUSTOM_MODULES]: 'Custom Modules',
  [ROUTES.ORG_ADMIN]: 'Organization Admin',
  [ROUTES.EXTRA_ADMIN]: 'Extra Admin Provisioning',
  [ROUTES.CHANGE_PASSWORD]: 'Change Password',
  [ACADEMY_ROUTES.EXAMS]: 'Exams & Assessments',
  [ACADEMY_ROUTES.QUESTION_BANK]: 'Question Bank',
  [ACADEMY_ROUTES.MODULE_REQUESTS]: 'Module Requests',
  [ACADEMY_ROUTES.ACTIVITY]: 'Activity Log',
  [ACADEMY_ROUTES.ANALYTICS]: 'Analytics & Reports',
  [ACADEMY_ROUTES.SETTINGS]: 'Settings',
  [ACADEMY_ROUTES.ADD_ACADEMY]: 'Add Academy',
  [ACADEMY_ROUTES.ACADEMY_ACCESS]: 'Academy Roles & Users',
  [ACADEMY_ROUTES.PLATFORM_ADMINS]: 'Platform Admins',
  [ACADEMY_ROUTES.QUOTAS]: 'Quotas & Usage',
}

export function AppLayout({ children, nav, title }: AppLayoutProps) {
  const { access, user, logout, login } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [switchingRole, setSwitchingRole] = useState(false)
  const showTestAuthSwitcher = developmentAuthService.isEnabled()

  const pageTitle =
    title ??
    PAGE_TITLES[location.pathname] ??
    (location.pathname.startsWith(`${ROUTES.LEADS}/`)
      ? 'Lead Detail'
      : location.pathname.includes('/platform/organizations/')
        ? 'Organization Access'
        : 'Heftin Academy')

  const navigation = nav ?? (
    <AppNavigation tone="light" onNavigate={() => setDrawerOpen(false)} />
  )
  const brandTitle = access.heftin_admin ? 'Heftin Admin' : 'Heftin Academy'
  const workspaceLabel = access.heftin_admin
    ? 'Platform Control Plane'
    : user?.organization?.display_name || user?.organization?.name || 'Individual Learner'
  const roleLabel = access.heftin_admin
    ? 'Super Admin'
    : access.org_admin
      ? 'Organization Admin'
      : user?.role?.display_name || (access.student ? 'Student' : 'Faculty')

  const currentRoleKey: DemoRoleKey = access.heftin_admin
    ? 'super_admin'
    : access.org_admin
      ? 'org_admin'
      : access.student
        ? user?.organization
          ? 'student'
          : 'individual'
        : 'faculty'

  const initials = (user?.full_name || user?.email || 'U')
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('') || 'U'

  async function handleQuickSwitch(nextRole: DemoRoleKey) {
    if (nextRole === currentRoleKey || switchingRole) return
    const preset = DEMO_ROLE_PRESETS.find((item) => item.key === nextRole)
    if (!preset) return
    setSwitchingRole(true)
    try {
      await login({ login: preset.login, password: preset.password }, true)
      navigate(ROUTES.DASHBOARD, { replace: true })
    } finally {
      setSwitchingRole(false)
    }
  }

  async function handleLogout() {
    await logout()
    navigate(ROUTES.LOGIN, { replace: true })
  }

  return (
    <div className="flex min-h-screen bg-surface text-foreground">
      {/* Desktop Sidebar (fixed/static) */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-56 flex-col overflow-y-auto border-r border-border bg-card lg:flex">
        <div className="flex h-11 shrink-0 items-center gap-2 border-b border-border px-3">
          <Link to={ROUTES.DASHBOARD} className="flex min-w-0 items-center gap-2">
            <img
              src="/heftin-logo.png"
              alt="Heftin Academy"
              className="h-6 w-6 shrink-0 rounded-control border border-border bg-white object-cover"
            />
            <div className="min-w-0 leading-tight">
              <p className="truncate font-display text-xs font-semibold tracking-tight text-foreground-strong">
                {brandTitle}
              </p>
              <p className="truncate text-[10px] text-muted">{workspaceLabel}</p>
            </div>
          </Link>
        </div>

        <nav className="px-2 py-1.5">{navigation}</nav>

        <div className="space-y-1 border-t border-border p-2">
          <Link
            to={ROUTES.CHANGE_PASSWORD}
            className={cn(
              'flex items-center gap-2 rounded-control px-2 py-1 text-xs font-medium transition-colors',
              location.pathname === ROUTES.CHANGE_PASSWORD
                ? 'bg-primary-soft text-primary-dark'
                : 'text-muted hover:bg-surface hover:text-foreground-strong',
            )}
          >
            <KeyRound size={13} aria-hidden="true" />
            <span>Change password</span>
          </Link>

          <div className="flex items-center gap-2 rounded-control border border-border bg-surface px-2 py-1.5">
            <Link
              to={ACADEMY_ROUTES.SETTINGS}
              className="flex min-w-0 flex-1 items-center gap-2"
              title="Open My Profile"
            >
              <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary-soft text-[10px] font-bold text-primary-dark">
                {initials}
              </div>
              <div className="min-w-0 flex-1 leading-tight">
                <p className="truncate text-xs font-semibold text-foreground-strong">
                  {user?.full_name || user?.email || 'Account'}
                </p>
                <p className="truncate text-[10px] text-muted">{roleLabel}</p>
              </div>
            </Link>
            <button
              type="button"
              onClick={() => void handleLogout()}
              title="Sign out"
              aria-label="Sign out"
              className="rounded-control p-1 text-muted transition-colors hover:bg-primary-soft hover:text-primary-dark"
            >
              <LogOut size={13} />
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setDrawerOpen(false)
          }}
        >
          <div className="fixed inset-0 bg-primary-shade-5/45 backdrop-blur-[1px]" />
          <aside className="relative z-10 flex w-60 max-w-[85vw] flex-col overflow-y-auto border-r border-border bg-card shadow-2xl">
            <div className="flex h-11 shrink-0 items-center justify-between border-b border-border px-3">
              <div className="flex items-center gap-2">
                <img
                  src="/heftin-logo.png"
                  alt="Heftin Academy"
                  className="h-6 w-6 rounded-control border border-border bg-white object-cover"
                />
                <span className="font-display text-xs font-semibold text-foreground-strong">
                  {brandTitle}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close navigation"
                className="rounded-control p-1 text-muted hover:bg-surface hover:text-foreground-strong"
              >
                <X size={16} />
              </button>
            </div>
            <nav className="px-2 py-1.5">{navigation}</nav>
            <div className="space-y-1 border-t border-border p-2">
              <Link
                to={ROUTES.CHANGE_PASSWORD}
                onClick={() => setDrawerOpen(false)}
                className="flex w-full items-center justify-center gap-2 rounded-control border border-border bg-card px-2.5 py-1.5 text-xs font-semibold text-foreground-strong hover:bg-surface"
              >
                <KeyRound size={13} />
                Change password
              </Link>
              <button
                type="button"
                onClick={() => void handleLogout()}
                className="flex w-full items-center justify-center gap-2 rounded-control border border-border bg-surface px-2.5 py-1.5 text-xs font-semibold text-foreground-strong hover:bg-primary-soft hover:text-primary-dark"
              >
                <LogOut size={13} />
                Sign out
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex min-w-0 flex-1 flex-col lg:pl-56">
        <header className="sticky top-0 z-30 flex h-11 items-center justify-between gap-3 border-b border-border bg-card px-4 sm:px-5">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open navigation"
              className="rounded-control p-1 text-muted hover:bg-surface hover:text-foreground-strong lg:hidden"
            >
              <Menu size={18} />
            </button>
            <h1 className="truncate font-display text-sm font-semibold text-foreground-strong">
              {pageTitle}
            </h1>
          </div>

          <div className="flex items-center gap-2">
            {showTestAuthSwitcher && (
              <div className="hidden items-center gap-1.5 rounded-control border border-border bg-surface px-2.5 py-1 sm:flex">
                <ShieldCheck size={13} className="text-primary" aria-hidden="true" />
                <label htmlFor="role-switcher" className="sr-only">
                  Switch role workspace
                </label>
                <select
                  id="role-switcher"
                  value={currentRoleKey}
                  disabled={switchingRole}
                  onChange={(event) =>
                    void handleQuickSwitch(event.target.value as DemoRoleKey)
                  }
                  className="cursor-pointer bg-transparent text-xs font-semibold text-foreground-strong outline-none"
                >
                  {DEMO_ROLE_PRESETS.map((preset) => (
                    <option key={preset.key} value={preset.key}>
                      {preset.label}
                    </option>
                  ))}
                </select>
                {switchingRole && (
                  <RefreshCw size={12} className="animate-spin text-primary" />
                )}
              </div>
            )}

            <Link
              to={ROUTES.CHANGE_PASSWORD}
              className="hidden items-center gap-1.5 rounded-control border border-border bg-card px-2.5 py-1 text-xs font-semibold text-foreground transition-colors hover:bg-surface xl:inline-flex"
            >
              <KeyRound size={12} className="text-primary" aria-hidden="true" />
              Change password
            </Link>

            <span
              className={cn(
                'hidden rounded-control border px-2.5 py-1 text-xs font-semibold md:inline-flex',
                access.heftin_admin
                  ? 'border-primary/30 bg-primary-soft text-primary-dark'
                  : 'border-border bg-surface text-muted',
              )}
            >
              {roleLabel}
            </span>
          </div>
        </header>

        <main className="flex-1 px-4 py-4 sm:px-6 sm:py-5">
          <div className="mx-auto max-w-7xl space-y-5">
            <PasswordReminder />
            {children}
          </div>
        </main>
      </div>
    </div>
  )
}
