import { useState, type ReactNode } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { LogOut, Menu, X } from 'lucide-react'
import { PasswordReminder } from '@/components/auth/PasswordReminder'
import { NotificationBell } from '@/components/notifications/NotificationBell'
import { AppNavigation } from '@/navigation/AppNavigation'
import { useAuth } from '@/contexts/useAuth'
import { ACADEMY_ROUTES } from '@/lib/academy-routes'
import { ROUTES } from '@/lib/constants'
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
  [ROUTES.EXTRA_ADMIN]: 'Custom Staff Provisioning',
  [ROUTES.CHANGE_PASSWORD]: 'Change Password',
  [ACADEMY_ROUTES.EXAMS]: 'Exams & Assessments',
  [ACADEMY_ROUTES.QUESTION_BANK]: 'Question Bank',
  [ACADEMY_ROUTES.PYQS]: 'PYQ Archive',
  [ACADEMY_ROUTES.MODULE_REQUESTS]: 'Module Requests',
  [ACADEMY_ROUTES.ACTIVITY]: 'Audit & Activity Log',
  [ACADEMY_ROUTES.ANALYTICS]: 'Analytics & Reports',
  [ACADEMY_ROUTES.SETTINGS]: 'Settings',
  [ACADEMY_ROUTES.ADD_ACADEMY]: 'Add Academy',
  [ACADEMY_ROUTES.ACADEMY_ACCESS]: 'Academy Roles & Users',
  [ACADEMY_ROUTES.PLATFORM_ADMINS]: 'Platform Admins',
  [ACADEMY_ROUTES.QUOTAS]: 'Quotas & Usage',
}

export function AppLayout({ children, nav, title }: AppLayoutProps) {
  const { access, user, logout } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const [drawerOpen, setDrawerOpen] = useState(false)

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

  const roleLabel = access.heftin_admin
    ? 'Super Admin'
    : access.org_admin
      ? 'Organization Admin'
      : user?.role?.display_name || (access.student ? 'Student' : 'Faculty')


  const initials = (user?.full_name || user?.email || 'U')
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('') || 'U'
  async function handleLogout() {
    await logout()
    navigate(ROUTES.LOGIN, { replace: true })
  }

  return (
    <div className="flex min-h-screen bg-surface text-foreground">
      {/* Fixed Non-Scrolling Desktop Sidebar */}
      <aside
        aria-label="Primary navigation"
        className="hidden md:fixed md:inset-y-0 md:left-0 md:z-40 md:flex md:w-64 md:flex-col md:border-r md:border-border md:bg-card"
      >
        <div className="flex h-16 shrink-0 items-center gap-2.5 border-b border-border px-4">
          <Link to={ROUTES.DASHBOARD} className="flex items-center gap-2.5">
            <img
              src="/heftin-logo.png"
              alt="Heftin Academy"
              className="h-8 w-8 rounded-control border border-border bg-white object-cover"
            />
            <span className="font-display text-sm font-semibold text-foreground-strong">
              {brandTitle}
            </span>
          </Link>
        </div>
        <nav className="flex-1 overflow-y-auto px-3.5 py-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {navigation}
        </nav>
        <div className="shrink-0 border-t border-border p-3">
          <button
            type="button"
            onClick={() => void handleLogout()}
            className="flex w-full items-center justify-center gap-2 rounded-control border border-border bg-surface px-3.5 py-2 text-xs font-semibold text-foreground-strong hover:bg-primary-soft hover:text-primary-dark"
          >
            <LogOut size={14} />
            Sign out
          </button>
        </div>
      </aside>

      {/* Mobile Drawer (< 768px) */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-50 flex md:hidden"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setDrawerOpen(false)
          }}
        >
          <div className="fixed inset-0 bg-primary-shade-5/45 backdrop-blur-[1px]" />
          <aside className="relative z-10 flex w-72 max-w-[85vw] flex-col border-r border-border bg-card shadow-2xl">
            <div className="flex h-16 items-center justify-between border-b border-border px-4">
              <div className="flex items-center gap-2.5">
                <img
                  src="/heftin-logo.png"
                  alt="Heftin Academy"
                  className="h-8 w-8 rounded-control border border-border bg-white object-cover"
                />
                <span className="font-display text-sm font-semibold text-foreground-strong">
                  {brandTitle}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close navigation"
                className="rounded-control p-1.5 text-muted hover:bg-surface hover:text-foreground-strong"
              >
                <X size={18} />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto px-3 py-3">{navigation}</nav>
            <div className="shrink-0 border-t border-border p-3">
              <button
                type="button"
                onClick={() => void handleLogout()}
                className="flex w-full items-center justify-center gap-2 rounded-control border border-border bg-surface px-3.5 py-2 text-xs font-semibold text-foreground-strong hover:bg-primary-soft hover:text-primary-dark"
              >
                <LogOut size={14} />
                Sign out
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex min-w-0 flex-1 flex-col md:pl-64">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-border bg-card px-5 sm:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open navigation"
              className="rounded-control p-1.5 text-muted hover:bg-surface hover:text-foreground-strong md:hidden"
            >
              <Menu size={20} />
            </button>
            <Link to={ROUTES.DASHBOARD} className="flex shrink-0 items-center gap-2 md:hidden">
              <img src="/heftin-logo.png" alt="Heftin Academy" className="h-7 w-7 rounded-md border border-border bg-white object-cover" />
            </Link>
            <h1 className="truncate font-display text-base font-semibold text-foreground-strong">
              {pageTitle}
            </h1>
          </div>
          <div className="flex items-center gap-2.5">
            <NotificationBell />
            <Link
              to={ACADEMY_ROUTES.SETTINGS}
              title="Open My profile"
              className="hidden items-center gap-2 rounded-md border border-border bg-surface px-2.5 py-1 text-xs font-medium text-foreground-strong transition-colors hover:bg-primary-soft/40 sm:flex"
            >
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary-soft text-[10px] font-semibold text-primary-dark">{initials}</span>
              <span className="max-w-[120px] truncate">{roleLabel}</span>
            </Link>
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="inline-flex items-center gap-1.5 rounded-md border border-border bg-surface px-2.5 py-1.5 text-xs font-semibold text-foreground-strong transition-colors hover:border-danger/30 hover:bg-danger/10 hover:text-danger"
            >
              <LogOut size={13} />
              <span className="hidden sm:inline">Sign out</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-5 sm:p-8">
          <div className="mx-auto max-w-7xl space-y-6">
            <PasswordReminder />
            {children}
          </div>
        </main>
      </div>
    </div>
  )
}