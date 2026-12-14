
import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'

import { ProtectedRoute } from '@/components/auth/ProtectedRoute'
import { PublicOnlyRoute } from '@/components/auth/PublicOnlyRoute'
import { Spinner } from '@/components/ui/Spinner'

import { useAuth } from '@/contexts/useAuth'

import { AppLayout } from '@/layouts/AppLayout'
import { AuthLayout } from '@/layouts/AuthLayout'

import { ACADEMY_ROUTES } from '@/lib/academy-routes'
import { resolveDashboardView } from '@/lib/dashboard-view'
import { ROUTES } from '@/lib/constants'
import { RIGHTS } from '@/lib/rights'

import { AcademyAccessPage } from '@/pages/AcademyAccessPage'
import { ActivityPage } from '@/pages/ActivityPage'
import { AddAcademyPage } from '@/pages/AddAcademyPage'
import { AnalyticsPage } from '@/pages/AnalyticsPage'
import { BatchesPage } from '@/pages/BatchesPage'
import { CatalogPage } from '@/pages/CatalogPage'
import { ChangePasswordPage } from '@/pages/ChangePasswordPage'
import { ContactPage } from '@/pages/ContactPage'
import { CustomModulesPage } from '@/pages/CustomModulesPage'
import { DepartmentsPage } from '@/pages/DepartmentsPage'
import { DesignSystemPage } from '@/pages/DesignSystemPage'
import { ExamsPage } from '@/pages/ExamsPage'
import { ExtraAdminPage } from '@/pages/ExtraAdminPage'
import { ForgotPasswordPage } from '@/pages/ForgotPasswordPage'
import { HomePage } from '@/pages/HomePage'
import { LeadDetailPage } from '@/pages/LeadDetailPage'
import { LeadsPage } from '@/pages/LeadsPage'
import { LoginPage } from '@/pages/LoginPage'
import { ModuleRequestsPage } from '@/pages/ModuleRequestsPage'
import { NotFoundPage } from '@/pages/NotFoundPage'
import { OnboardingRequestPage } from '@/pages/OnboardingRequestPage'
import { OrgAdminPage } from '@/pages/OrgAdminPage'
import { OrganizationAccessPage } from '@/pages/OrganizationAccessPage'
import { PlatformAdminsPage } from '@/pages/PlatformAdminsPage'
import { PlatformPage } from '@/pages/PlatformPage'
import { QuestionBankPage } from '@/pages/QuestionBankPage'
import { QuotasPage } from '@/pages/QuotasPage'
import { ResetPasswordPage } from '@/pages/ResetPasswordPage'
import { RolesPage } from '@/pages/RolesPage'
import { SessionErrorPage } from '@/pages/SessionErrorPage'
import { SettingsPage } from '@/pages/SettingsPage'
import { SignupPage } from '@/pages/SignupPage'
import { UsersPage } from '@/pages/UsersPage'

// ============================================================
// 1. LAZY-LOADED DASHBOARDS
// ============================================================

const SuperAdminDashboard = lazy(() =>
  import('@/components/dashboard/SuperAdminDashboard').then((m) => ({
    default: m.SuperAdminDashboard,
  })),
)

const OrgAdminDashboard = lazy(() =>
  import('@/components/dashboard/OrgAdminDashboard').then((m) => ({
    default: m.OrgAdminDashboard,
  })),
)

const FacultyDashboard = lazy(() =>
  import('@/components/dashboard/FacultyDashboard').then((m) => ({
    default: m.FacultyDashboard,
  })),
)

const StudentDashboard = lazy(() =>
  import('@/components/dashboard/StudentDashboard').then((m) => ({
    default: m.StudentDashboard,
  })),
)

// ============================================================
// 2. DASHBOARD PAGE
// ============================================================

export function DashboardPage() {
  const { user, access } = useAuth()

  if (!user) return null

  const view = resolveDashboardView(access, user.rights ?? [])

  return (
    <AppLayout>
      <Suspense
        fallback={
          <div className="flex h-64 items-center justify-center">
            <Spinner size="md" />
          </div>
        }
      >
        {view === 'super_admin' && <SuperAdminDashboard />}
        {view === 'org_admin' && <OrgAdminDashboard />}
        {view === 'faculty' && <FacultyDashboard />}
        {view === 'student' && <StudentDashboard />}
      </Suspense>
    </AppLayout>
  )
}

// ============================================================
// 3. LAZY PAGE HELPER
// ============================================================

function lazyPage<
  T extends Record<string, React.ComponentType<any>>,
  K extends keyof T,
>(
  loader: () => Promise<T>,
  exportName: K,
) {
  return lazy(async () => {
    const mod = await loader()
    return { default: mod[exportName] }
  })
}

// ============================================================
// 4. ROUTE GUARDS
// ============================================================

// Extra Admin Route
function ExtraAdminRoute() {
  const { access } = useAuth()

  const isSupportedAdmin = access.heftin_admin || access.org_admin

  const requiredRights = access.heftin_admin
    ? [
        RIGHTS.PLATFORM_ORGS_VIEW,
        RIGHTS.PLATFORM_ROLES_EDIT,
        RIGHTS.PLATFORM_USERS_EDIT,
        RIGHTS.PLATFORM_ROLES_ASSIGN,
      ]
    : [
        RIGHTS.ROLES_VIEW,
        RIGHTS.ROLES_CREATE,
        RIGHTS.ROLES_EDIT,
        RIGHTS.USERS_CREATE,
        RIGHTS.ROLES_ASSIGN,
      ]

  return (
    <ProtectedRoute
      allowed={isSupportedAdmin}
      requiredRights={requiredRights}
    >
      <ExtraAdminPage />
    </ProtectedRoute>
  )
}

// Platform Admin Route
function PlatformAdminRoute({
  children,
  requiredRights,
}: {
  children: React.ReactNode
  requiredRights?: readonly string[]
}) {
  const { access } = useAuth()

  const isPlatformAdmin = access?.heftin_admin === true

  const resolvedRights = requiredRights ?? [
    RIGHTS.PLATFORM_ORGS_VIEW,
    RIGHTS.PLATFORM_CEILINGS_EDIT,
  ]

  return (
    <ProtectedRoute
      allowed={isPlatformAdmin}
      requiredRights={resolvedRights}
    >
      {children}
    </ProtectedRoute>
  )
}

// Admin Only Route
function AdminOnlyRoute({
  children,
}: {
  children: React.ReactNode
}) {
  const { access } = useAuth()

  return (
    <ProtectedRoute
      allowed={access.heftin_admin || access.org_admin}
    >
      {children}
    </ProtectedRoute>
  )
}

// Staff or Admin Route
function StaffOrAdminRoute({
  children,
}: {
  children: React.ReactNode
}) {
  const { access, hasRight } = useAuth()

  const allowed =
    !access.student &&
    (
      access.heftin_admin ||
      access.org_admin ||
      hasRight(RIGHTS.TESTS_PUBLISH)
    )

  return (
    <ProtectedRoute allowed={allowed}>
      {children}
    </ProtectedRoute>
  )
}

// Exams Access Route
function ExamsAccessRoute({
  children,
}: {
  children: React.ReactNode
}) {
  const { access, hasRight } = useAuth()

  const allowed =
    access.heftin_admin ||
    access.org_admin ||
    hasRight(RIGHTS.TESTS_VIEW) ||
    hasRight(RIGHTS.TESTS_PUBLISH)

  return (
    <ProtectedRoute allowed={allowed}>
      {children}
    </ProtectedRoute>
  )
}

// ============================================================
// 5. APPLICATION ROUTER
// ============================================================

export function AppRouter() {
  return (
    <Routes>

      {/* PUBLIC ROUTES */}

      <Route
        path={ROUTES.HOME}
        element={<HomePage />}
      />

      <Route
        path="/unified"
        element={<Navigate to={ROUTES.LOGIN} replace />}
      />

      <Route
        path="/auth-suite"
        element={<Navigate to={ROUTES.LOGIN} replace />}
      />

      <Route
        path="/auth-samples"
        element={<Navigate to={ROUTES.LOGIN} replace />}
      />

      <Route
        path="/session-lifecycle"
        element={<Navigate to={ROUTES.SESSION_ERROR} replace />}
      />

      <Route
        path={ROUTES.SIGNUP}
        element={<SignupPage />}
      />

      <Route
        path={ROUTES.CONTACT}
        element={<ContactPage />}
      />

      <Route
        path={ROUTES.REQUEST_ACCESS}
        element={<OnboardingRequestPage />}
      />

      <Route
        path={ROUTES.SESSION_ERROR}
        element={<SessionErrorPage />}
      />

      {/* PROTECTED ROUTES */}

      <Route element={<ProtectedRoute />}>

        <Route
          path={ROUTES.CHANGE_PASSWORD}
          element={<ChangePasswordPage />}
        />

        <Route
          path={ROUTES.DASHBOARD}
          element={<DashboardPage />}
        />

        <Route
          path={ROUTES.WORKSPACE}
          element={
            <Navigate to={ROUTES.DASHBOARD} replace />
          }
        />

        <Route
          path={ROUTES.EXTRA_ADMIN}
          element={<ExtraAdminRoute />}
        />

        {/* EXAMS */}

        <Route
          path={ACADEMY_ROUTES.EXAMS}
          element={
            <ExamsAccessRoute>
              <ExamsPage />
            </ExamsAccessRoute>
          }
        />

        {/* QUESTION BANK */}

        <Route
          path={ACADEMY_ROUTES.QUESTION_BANK}
          element={
            <StaffOrAdminRoute>
              <QuestionBankPage />
            </StaffOrAdminRoute>
          }
        />

        {/* MODULE REQUESTS */}

        <Route
          path={ACADEMY_ROUTES.MODULE_REQUESTS}
          element={
            <AdminOnlyRoute>
              <ModuleRequestsPage />
            </AdminOnlyRoute>
          }
        />

        {/* ACTIVITY */}

        <Route
          path={ACADEMY_ROUTES.ACTIVITY}
          element={
            <AdminOnlyRoute>
              <ActivityPage />
            </AdminOnlyRoute>
          }
        />

        {/* ANALYTICS AND SETTINGS */}

        <Route
          path={ACADEMY_ROUTES.ANALYTICS}
          element={<AnalyticsPage />}
        />

        <Route
          path={ACADEMY_ROUTES.SETTINGS}
          element={<SettingsPage />}
        />

        {/* ADD ACADEMY */}

        <Route
          path={ACADEMY_ROUTES.ADD_ACADEMY}
          element={
            <PlatformAdminRoute>
              <AddAcademyPage />
            </PlatformAdminRoute>
          }
        />

        {/* ACADEMY ACCESS */}

        <Route
          path={ACADEMY_ROUTES.ACADEMY_ACCESS}
          element={
            <PlatformAdminRoute
              requiredRights={[
                RIGHTS.PLATFORM_ORGS_VIEW,
                RIGHTS.PLATFORM_ROLES_EDIT,
                RIGHTS.PLATFORM_ROLES_ASSIGN,
                RIGHTS.PLATFORM_USERS_EDIT,
              ]}
            >
              <AcademyAccessPage />
            </PlatformAdminRoute>
          }
        />

        {/* PLATFORM ADMINS */}

        <Route
          path={ACADEMY_ROUTES.PLATFORM_ADMINS}
          element={
            <PlatformAdminRoute>
              <PlatformAdminsPage />
            </PlatformAdminRoute>
          }
        />

        {/* QUOTAS */}

        <Route
          path={ACADEMY_ROUTES.QUOTAS}
          element={
            <PlatformAdminRoute>
              <QuotasPage />
            </PlatformAdminRoute>
          }
        />

        {/* USERS */}

        <Route
          path={ROUTES.USERS}
          element={
            <ProtectedRoute requiredRight={RIGHTS.USERS_VIEW}>
              <UsersPage />
            </ProtectedRoute>
          }
        />

        {/* ROLES */}

        <Route
          path={ROUTES.ROLES}
          element={
            <ProtectedRoute requiredRight={RIGHTS.ROLES_VIEW}>
              <RolesPage />
            </ProtectedRoute>
          }
        />

        {/* DEPARTMENTS */}

        <Route
          path={ROUTES.DEPARTMENTS}
          element={
            <ProtectedRoute
              requiredRight={RIGHTS.DEPARTMENTS_VIEW}
            >
              <DepartmentsPage />
            </ProtectedRoute>
          }
        />

        {/* BATCHES */}

        <Route
          path={ROUTES.BATCHES}
          element={
            <ProtectedRoute
              requiredRight={RIGHTS.BATCHES_VIEW}
            >
              <BatchesPage />
            </ProtectedRoute>
          }
        />

        {/* CUSTOM MODULES */}

        <Route
          path={ROUTES.CUSTOM_MODULES}
          element={
            <ProtectedRoute
              requiredRight={RIGHTS.CUSTOM_MODULES_VIEW}
            >
              <CustomModulesPage />
            </ProtectedRoute>
          }
        />

        {/* PLATFORM */}

        <Route
          path={ROUTES.PLATFORM}
          element={
            <PlatformAdminRoute>
              <PlatformPage />
            </PlatformAdminRoute>
          }
        />

        {/* LEADS */}

        <Route
          path={ROUTES.LEADS}
          element={
            <PlatformAdminRoute
              requiredRights={[RIGHTS.PLATFORM_LEADS_VIEW]}
            >
              <LeadsPage />
            </PlatformAdminRoute>
          }
        />

        <Route
          path={`${ROUTES.LEADS}/:leadId`}
          element={
            <PlatformAdminRoute
              requiredRights={[RIGHTS.PLATFORM_LEADS_VIEW]}
            >
              <LeadDetailPage />
            </PlatformAdminRoute>
          }
        />

        {/* ORGANIZATION ADMIN */}

        <Route
          path={ROUTES.ORG_ADMIN}
          element={
            <ProtectedRoute
              requiredRight={RIGHTS.ROLES_VIEW}
              allowOrgAdmin
            >
              <OrgAdminPage />
            </ProtectedRoute>
          }
        />

        {/* SUPER ADMIN REDIRECT */}

        <Route
          path={ROUTES.SUPER_ADMIN}
          element={
            <Navigate to={ROUTES.CATALOG} replace />
          }
        />

        {/* ORGANIZATION ACCESS */}

        <Route
          path={ROUTES.PLATFORM_ORG_ACCESS}
          element={
            <PlatformAdminRoute
              requiredRights={[
                RIGHTS.PLATFORM_ORGS_VIEW,
                RIGHTS.PLATFORM_ROLES_EDIT,
                RIGHTS.PLATFORM_ROLES_ASSIGN,
                RIGHTS.PLATFORM_USERS_EDIT,
              ]}
            >
              <OrganizationAccessPage />
            </PlatformAdminRoute>
          }
        />

        {/* CATALOG */}

        <Route
          path={ROUTES.CATALOG}
          element={
            <ProtectedRoute
              anyOfRights={[
                RIGHTS.ROLES_VIEW,
                RIGHTS.CUSTOM_MODULES_VIEW,
                RIGHTS.PLATFORM_CATALOG_VIEW,
              ]}
            >
              <CatalogPage />
            </ProtectedRoute>
          }
        />

        {/* DESIGN SYSTEM */}

        <Route
          path={ROUTES.DESIGN_SYSTEM}
          element={
            import.meta.env.DEV
              ? <DesignSystemPage />
              : <NotFoundPage />
          }
        />

      </Route>

      {/* AUTHENTICATION ROUTES */}

      <Route element={<AuthLayout />}>

        <Route element={<PublicOnlyRoute />}>

          <Route
            path={ROUTES.LOGIN}
            element={<LoginPage />}
          />

          <Route
            path={ROUTES.FORGOT_PASSWORD}
            element={<ForgotPasswordPage />}
          />

          <Route
            path={ROUTES.RESET_PASSWORD}
            element={<ResetPasswordPage />}
          />

        </Route>

        {/* NOT FOUND */}

        <Route
          path={ROUTES.NOT_FOUND}
          element={<NotFoundPage />}
        />

      </Route>

    </Routes>
  )
}
