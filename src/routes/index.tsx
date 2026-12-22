import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { ProtectedRoute } from '@/components/auth/ProtectedRoute'
import { PublicOnlyRoute } from '@/components/auth/PublicOnlyRoute'
import { Spinner } from '@/components/ui/Spinner'
import { useAuth } from '@/contexts/useAuth'
import { AuthLayout } from '@/layouts/AuthLayout'
import { ACADEMY_ROUTES } from '@/lib/academy-routes'
import { ROUTES } from '@/lib/constants'
import { RIGHTS } from '@/lib/rights'

const AcademyAccessPage = lazy(() =>
  import('@/pages/AcademyAccessPage').then((m) => ({ default: m.AcademyAccessPage })),
)
const PlansPage = lazy(() =>
  import('@/pages/PlansPage').then((m) => ({ default: m.PlansPage })),
)
const PlatformPlansPage = lazy(() =>
  import('@/pages/PlatformPlansPage').then((m) => ({
    default: m.PlatformPlansPage,
  })),
)
const ActivityPage = lazy(() =>
  import('@/pages/ActivityPage').then((m) => ({ default: m.ActivityPage })),
)
const AddAcademyPage = lazy(() =>
  import('@/pages/AddAcademyPage').then((m) => ({ default: m.AddAcademyPage })),
)
const AnalyticsPage = lazy(() =>
  import('@/pages/AnalyticsPage').then((m) => ({ default: m.AnalyticsPage })),
)
const BatchesPage = lazy(() =>
  import('@/pages/BatchesPage').then((m) => ({ default: m.BatchesPage })),
)
const CatalogPage = lazy(() =>
  import('@/pages/CatalogPage').then((m) => ({ default: m.CatalogPage })),
)
const ChangePasswordPage = lazy(() =>
  import('@/pages/ChangePasswordPage').then((m) => ({ default: m.ChangePasswordPage })),
)
const ContactPage = lazy(() =>
  import('@/pages/ContactPage').then((m) => ({ default: m.ContactPage })),
)
const CustomModulesPage = lazy(() =>
  import('@/pages/CustomModulesPage').then((m) => ({ default: m.CustomModulesPage })),
)
const DashboardPage = lazy(() =>
  import('@/pages/DashboardPage').then((m) => ({ default: m.DashboardPage })),
)
const DepartmentsPage = lazy(() =>
  import('@/pages/DepartmentsPage').then((m) => ({ default: m.DepartmentsPage })),
)
const DesignSystemPage = lazy(() =>
  import('@/pages/DesignSystemPage').then((m) => ({ default: m.DesignSystemPage })),
)
const ExamsPage = lazy(() =>
  import('@/pages/ExamsPage').then((m) => ({ default: m.ExamsPage })),
)
const ExtraAdminPage = lazy(() =>
  import('@/pages/ExtraAdminPage').then((m) => ({ default: m.ExtraAdminPage })),
)
const ForgotPasswordPage = lazy(() =>
  import('@/pages/ForgotPasswordPage').then((m) => ({ default: m.ForgotPasswordPage })),
)
const HomePage = lazy(() =>
  import('@/pages/HomePage').then((m) => ({ default: m.HomePage })),
)
const LeadDetailPage = lazy(() =>
  import('@/pages/LeadDetailPage').then((m) => ({ default: m.LeadDetailPage })),
)
const LeadsPage = lazy(() =>
  import('@/pages/LeadsPage').then((m) => ({ default: m.LeadsPage })),
)
const LoginPage = lazy(() =>
  import('@/pages/LoginPage').then((m) => ({ default: m.LoginPage })),
)
const ModuleRequestsPage = lazy(() =>
  import('@/pages/ModuleRequestsPage').then((m) => ({ default: m.ModuleRequestsPage })),
)
const NotFoundPage = lazy(() =>
  import('@/pages/NotFoundPage').then((m) => ({ default: m.NotFoundPage })),
)
const OrgAdminPage = lazy(() =>
  import('@/pages/OrgAdminPage').then((m) => ({ default: m.OrgAdminPage })),
)
const OrganizationAccessPage = lazy(() =>
  import('@/pages/OrganizationAccessPage').then((m) => ({ default: m.OrganizationAccessPage })),
)
const PlatformAdminsPage = lazy(() =>
  import('@/pages/PlatformAdminsPage').then((m) => ({ default: m.PlatformAdminsPage })),
)
const PlatformPage = lazy(() =>
  import('@/pages/PlatformPage').then((m) => ({ default: m.PlatformPage })),
)
const PyqsPage = lazy(() =>
  import('@/pages/PyqsPage').then((m) => ({ default: m.PyqsPage })),
)
const QuestionBankPage = lazy(() =>
  import('@/pages/QuestionBankPage').then((m) => ({ default: m.QuestionBankPage })),
)
const QuotasPage = lazy(() =>
  import('@/pages/QuotasPage').then((m) => ({ default: m.QuotasPage })),
)
const ResetPasswordPage = lazy(() =>
  import('@/pages/ResetPasswordPage').then((m) => ({ default: m.ResetPasswordPage })),
)
const RolesPage = lazy(() =>
  import('@/pages/RolesPage').then((m) => ({ default: m.RolesPage })),
)
const SessionErrorPage = lazy(() =>
  import('@/pages/SessionErrorPage').then((m) => ({ default: m.SessionErrorPage })),
)
const SettingsPage = lazy(() =>
  import('@/pages/SettingsPage').then((m) => ({ default: m.SettingsPage })),
)
const SignupPage = lazy(() =>
  import('@/pages/SignupPage').then((m) => ({ default: m.SignupPage })),
)
const UsersPage = lazy(() =>
  import('@/pages/UsersPage').then((m) => ({ default: m.UsersPage })),
)

function RouteFallback() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center">
      <Spinner size="md" />
    </div>
  )
}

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
    <ProtectedRoute allowed={isSupportedAdmin} requiredRights={requiredRights}>
      <ExtraAdminPage />
    </ProtectedRoute>
  )
}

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
    <ProtectedRoute allowed={isPlatformAdmin} requiredRights={resolvedRights}>
      {children}
    </ProtectedRoute>
  )
}

function AdminOnlyRoute({ children }: { children: React.ReactNode }) {
  const { access } = useAuth()
  return (
    <ProtectedRoute allowed={access.heftin_admin || access.org_admin}>
      {children}
    </ProtectedRoute>
  )
}

function StaffOrAdminRoute({ children }: { children: React.ReactNode }) {
  const { access, hasRight } = useAuth()
  const allowed =
    access.heftin_admin ||
    (!access.student &&
      (hasRight(RIGHTS.TESTS_PUBLISH) || hasRight(RIGHTS.MATERIAL_EDIT)))

  return (
    <ProtectedRoute
      allowed={allowed}
      anyOfRights={[RIGHTS.TESTS_PUBLISH, RIGHTS.MATERIAL_EDIT]}
    >
      {children}
    </ProtectedRoute>
  )
}

function ExamsAccessRoute({ children }: { children: React.ReactNode }) {
  const { access, hasRight } = useAuth()
  const allowed =
    access.heftin_admin ||
    hasRight(RIGHTS.TESTS_VIEW) ||
    hasRight(RIGHTS.TESTS_PUBLISH)

  return (
    <ProtectedRoute
      allowed={allowed}
      anyOfRights={[RIGHTS.TESTS_VIEW, RIGHTS.TESTS_PUBLISH]}
    >
      {children}
    </ProtectedRoute>
  )
}

function PyqsAccessRoute({ children }: { children: React.ReactNode }) {
  const { access, hasRight } = useAuth()
  const allowed =
    access.heftin_admin ||
    hasRight(RIGHTS.TESTS_VIEW) ||
    hasRight(RIGHTS.MATERIAL_VIEW) ||
    hasRight(RIGHTS.TESTS_PUBLISH) ||
    hasRight(RIGHTS.MATERIAL_EDIT)

  return (
    <ProtectedRoute
      allowed={allowed}
      anyOfRights={[
        RIGHTS.TESTS_VIEW,
        RIGHTS.MATERIAL_VIEW,
        RIGHTS.TESTS_PUBLISH,
        RIGHTS.MATERIAL_EDIT,
      ]}
    >
      {children}
    </ProtectedRoute>
  )
}

export function AppRouter() {
  return (
    <Suspense fallback={<RouteFallback />}>
      <Routes>
        {/* Public routes */}
        <Route path={ROUTES.HOME} element={<HomePage />} />

        {/* Public Premium Plans landing page */}
        <Route path={ROUTES.PLANS} element={<PlansPage />} />

        <Route path="/unified" element={<Navigate to={ROUTES.LOGIN} replace />} />
        <Route path="/auth-suite" element={<Navigate to={ROUTES.LOGIN} replace />} />
        <Route path="/auth-samples" element={<Navigate to={ROUTES.LOGIN} replace />} />
        <Route
          path="/session-lifecycle"
          element={<Navigate to={ROUTES.SESSION_ERROR} replace />}
        />
        <Route path={ROUTES.SIGNUP} element={<SignupPage />} />
        <Route path={ROUTES.CONTACT} element={<ContactPage />} />
        <Route
          path={ROUTES.REQUEST_ACCESS}
          element={<Navigate to={ROUTES.LOGIN} replace />}
        />
        <Route path={ROUTES.SESSION_ERROR} element={<SessionErrorPage />} />

        {/* Protected application routes */}
        <Route element={<ProtectedRoute />}>
          <Route path={ROUTES.CHANGE_PASSWORD} element={<ChangePasswordPage />} />
          <Route path={ROUTES.DASHBOARD} element={<DashboardPage />} />
          <Route
            path={ROUTES.WORKSPACE}
            element={<Navigate to={ROUTES.DASHBOARD} replace />}
          />
          <Route path={ROUTES.EXTRA_ADMIN} element={<ExtraAdminRoute />} />

          <Route
            path={ACADEMY_ROUTES.EXAMS}
            element={
              <ExamsAccessRoute>
                <ExamsPage />
              </ExamsAccessRoute>
            }
          />

          <Route
            path={ACADEMY_ROUTES.QUESTION_BANK}
            element={
              <StaffOrAdminRoute>
                <QuestionBankPage />
              </StaffOrAdminRoute>
            }
          />

          <Route
            path={ACADEMY_ROUTES.PYQS}
            element={
              <PyqsAccessRoute>
                <PyqsPage />
              </PyqsAccessRoute>
            }
          />

          <Route
            path={ACADEMY_ROUTES.MODULE_REQUESTS}
            element={
              <AdminOnlyRoute>
                <ModuleRequestsPage />
              </AdminOnlyRoute>
            }
          />

          <Route
            path={ACADEMY_ROUTES.ACTIVITY}
            element={
              <AdminOnlyRoute>
                <ActivityPage />
              </AdminOnlyRoute>
            }
          />

          <Route path={ACADEMY_ROUTES.ANALYTICS} element={<AnalyticsPage />} />
          <Route path={ACADEMY_ROUTES.SETTINGS} element={<SettingsPage />} />

          {/* Platform admin routes */}
          <Route
            path={ACADEMY_ROUTES.ADD_ACADEMY}
            element={
              <PlatformAdminRoute>
                <AddAcademyPage />
              </PlatformAdminRoute>
            }
          />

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

          <Route
            path={ACADEMY_ROUTES.PLATFORM_ADMINS}
            element={
              <PlatformAdminRoute>
                <PlatformAdminsPage />
              </PlatformAdminRoute>
            }
          />

          <Route
            path={ACADEMY_ROUTES.QUOTAS}
            element={
              <PlatformAdminRoute>
                <QuotasPage />
              </PlatformAdminRoute>
            }
          />

          {/* Platform Plans management page */}
          <Route
            path={ACADEMY_ROUTES.PLANS}
            element={
              <PlatformAdminRoute
                requiredRights={[RIGHTS.PLATFORM_PLANS_VIEW]}
              >
                <PlatformPlansPage />
              </PlatformAdminRoute>
            }
          />

          <Route
            path={ACADEMY_ROUTES.RIGHTS_BUNDLES}
            element={<Navigate to={`${ROUTES.CATALOG}?tab=bundles`} replace />}
          />

          <Route
            path={ROUTES.USERS}
            element={
              <ProtectedRoute requiredRight={RIGHTS.USERS_VIEW}>
                <UsersPage />
              </ProtectedRoute>
            }
          />

          <Route
            path={ROUTES.ROLES}
            element={
              <ProtectedRoute requiredRight={RIGHTS.ROLES_VIEW}>
                <RolesPage />
              </ProtectedRoute>
            }
          />

          <Route
            path={ROUTES.DEPARTMENTS}
            element={
              <ProtectedRoute requiredRight={RIGHTS.DEPARTMENTS_VIEW}>
                <DepartmentsPage />
              </ProtectedRoute>
            }
          />

          <Route
            path={ROUTES.BATCHES}
            element={
              <ProtectedRoute requiredRight={RIGHTS.BATCHES_VIEW}>
                <BatchesPage />
              </ProtectedRoute>
            }
          />

          <Route
            path={ROUTES.CUSTOM_MODULES}
            element={
              <ProtectedRoute requiredRight={RIGHTS.CUSTOM_MODULES_VIEW}>
                <CustomModulesPage />
              </ProtectedRoute>
            }
          />

          <Route
            path={ROUTES.PLATFORM}
            element={
              <PlatformAdminRoute>
                <PlatformPage />
              </PlatformAdminRoute>
            }
          />

          <Route
            path={ROUTES.LEADS}
            element={
              <PlatformAdminRoute requiredRights={[RIGHTS.PLATFORM_LEADS_VIEW]}>
                <LeadsPage />
              </PlatformAdminRoute>
            }
          />

          <Route
            path={`${ROUTES.LEADS}/:leadId`}
            element={
              <PlatformAdminRoute requiredRights={[RIGHTS.PLATFORM_LEADS_VIEW]}>
                <LeadDetailPage />
              </PlatformAdminRoute>
            }
          />

          <Route
            path={ROUTES.ORG_ADMIN}
            element={
              <ProtectedRoute
  anyOfRights={[RIGHTS.ROLES_VIEW, RIGHTS.ORG_PROFILE_VIEW]}
  allowOrgAdmin
>
  <OrgAdminPage />
</ProtectedRoute>
            }
          />

          <Route
            path={ROUTES.SUPER_ADMIN}
            element={<Navigate to={ROUTES.CATALOG} replace />}
          />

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

          <Route
            path={ROUTES.DESIGN_SYSTEM}
            element={import.meta.env.DEV ? <DesignSystemPage /> : <NotFoundPage />}
          />
        </Route>

        {/* Authentication routes */}
        <Route element={<AuthLayout />}>
          <Route element={<PublicOnlyRoute />}>
            <Route path={ROUTES.LOGIN} element={<LoginPage />} />
            <Route path={ROUTES.FORGOT_PASSWORD} element={<ForgotPasswordPage />} />
            <Route path={ROUTES.RESET_PASSWORD} element={<ResetPasswordPage />} />
          </Route>

          <Route path={ROUTES.NOT_FOUND} element={<NotFoundPage />} />
        </Route>
      </Routes>
    </Suspense>
  )
}
