import { Navigate, Route, Routes } from 'react-router-dom'
import { ProtectedRoute } from '@/components/auth/ProtectedRoute'
import { PublicOnlyRoute } from '@/components/auth/PublicOnlyRoute'
import { useAuth } from '@/contexts/useAuth'
import { AuthLayout } from '@/layouts/AuthLayout'
import { ACADEMY_ROUTES } from '@/lib/academy-routes'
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
import { DashboardPage } from '@/pages/DashboardPage'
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

export function AppRouter() {
  return (
    <Routes>
      <Route path={ROUTES.HOME} element={<HomePage />} />
      <Route path="/unified" element={<Navigate to={ROUTES.LOGIN} replace />} />
      <Route path="/auth-suite" element={<Navigate to={ROUTES.LOGIN} replace />} />
      <Route path="/auth-samples" element={<Navigate to={ROUTES.LOGIN} replace />} />
      <Route path="/session-lifecycle" element={<Navigate to={ROUTES.SESSION_ERROR} replace />} />
      <Route path={ROUTES.SIGNUP} element={<SignupPage />} />
      <Route path={ROUTES.CONTACT} element={<ContactPage />} />
      <Route path={ROUTES.REQUEST_ACCESS} element={<OnboardingRequestPage />} />
      <Route path={ROUTES.SESSION_ERROR} element={<SessionErrorPage />} />

      <Route element={<ProtectedRoute />}>
        <Route path={ROUTES.CHANGE_PASSWORD} element={<ChangePasswordPage />} />
        <Route path={ROUTES.DASHBOARD} element={<DashboardPage />} />
        <Route path={ROUTES.WORKSPACE} element={<Navigate to={ROUTES.DASHBOARD} replace />} />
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
            <ProtectedRoute requiredRight={RIGHTS.ROLES_VIEW} allowOrgAdmin>
              <OrgAdminPage />
            </ProtectedRoute>
          }
        />

        <Route path={ROUTES.SUPER_ADMIN} element={<Navigate to={ROUTES.CATALOG} replace />} />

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

      <Route element={<AuthLayout />}>
        <Route element={<PublicOnlyRoute />}>
          <Route path={ROUTES.LOGIN} element={<LoginPage />} />
          <Route path={ROUTES.FORGOT_PASSWORD} element={<ForgotPasswordPage />} />
          <Route path={ROUTES.RESET_PASSWORD} element={<ResetPasswordPage />} />
        </Route>

        <Route path={ROUTES.NOT_FOUND} element={<NotFoundPage />} />
      </Route>
    </Routes>
  )
}