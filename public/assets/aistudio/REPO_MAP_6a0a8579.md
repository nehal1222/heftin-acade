<!-- Aider Studio repo map — auto-generated. Do not edit by hand. -->
# Repository Map

_193 files indexed · 0 summarized. Summaries, outlines (with line numbers) and metadata only — NOT file contents. To work on a file's actual code, `/read` or `/add` it by the path shown._

## .env
- VITE_API_BASE_URL=http://localhost:8001/api/v1

## .env.example
- VITE_API_BASE_URL=http://localhost:8001/api/v1

## .firebaserc
- {

## .gitignore
- logs

## docs/API_CONVENTIONS.md
- # Frontend API conventions  ·L1

## docs/design-system.md
- # Heftin Academy Design System  ·L1
- ## Conventions  ·L7
- ## Do  ·L15
- ## Don't  ·L21

## docs/FRONTEND_INTEGRATION_GAP_REPORT_LEADS.md
- # Academy frontend integration gap report: enquiries and lead operations  ·L1
- ## Scope and adaptation  ·L7
- ## Executive assessment  ·L15
- ## Confirmed current implementation  ·L28
- ## Gaps to close  ·L45
- ### P0 — make public submissions truthful and contract-backed  ·L47
- ### P1 — build the Academy lead-operations shell after the read APIs exist  ·L57
- ### P2 — complete product and quality work  ·L69
- ## Proposed Academy API agreement (pending backend approval)  ·L77
- ## Delivery roadmap  ·L94

## docs/HAC02-FE-10-click-through.md
- # HAC02-FE-10 click-through and implementation report  ·L1
- ## Decisions  ·L6
- ## Staging verification  ·L12
- ## Gap status  ·L26
- ## Validation evidence  ·L43

## docs/HAC03-integration-notes.md
- # HAC03 frontend integration notes  ·L1
- ## Verification status  ·L6
- ## 1. Rights catalog  ·L12
- ## 2. User edit  ·L23
- ## 3. User role  ·L37
- ## 4. Temporary password  ·L56
- ## 5. Platform organization twins  ·L65
- ### Roles (`platform.roles.edit`)  ·L69
- ### Users  ·L84
- ## 6. Role details  ·L102

## docs/HAC03-staging-smoke-checklist.md
- # HAC03 staging smoke checklist  ·L1
- ## Pending responsive and access checks  ·L20

## docs/LEAD_OPERATIONS_FRONTEND_TASK_LIST.md
- # Academy lead operations — frontend task list  ·L1
- ## [HAC-LEADS-FE-01] Public enquiry capture  ·L8
- ### Scope  ·L10
- ### Acceptance  ·L18
- ### Dependencies  ·L27
- ## [HAC-LEADS-FE-02] Lead dashboard and searchable list  ·L32
- ### Scope  ·L34
- ### Acceptance  ·L43
- ### Dependencies  ·L51
- ## [HAC-LEADS-FE-03] Lead detail and staff actions  ·L55

## docs/PROJECT_STRUCTURE.md
- # Heftin Academy frontend — project structure  ·L1
- ## Tree  ·L5
- ## Folder responsibilities  ·L33
- ### `src/pages/`  ·L35
- ### `src/routes/`  ·L39
- ### `src/components/ui/`  ·L46
- ### `src/services/`  ·L50
- ### `src/lib/`  ·L54

## docs/Sprint3.md
- # Heftin Academy — Sprint 3 (all remaining work)  ·L1
- ## 1. Where we are  ·L47
- ## 2. What this sprint delivers  ·L55
- ## 3. Shared vocabulary  ·L80
- ## 4. Who may do what  ·L96
- ## 5. Target tables (backend)  ·L112
- ## 6. Phases and gates  ·L120
- ## 7. Task board  ·L145
- ### 7.1 Backend  ·L150
- ### 7.2 Frontend  ·L178

## eslint.config.js
- import js from '@eslint/js'

## firebase.json
- {

## index.html
- <!doctype html>

## netlify.toml
- [build]

## package-lock.json
- {

## package.json
- {

## public/_redirects
- /*    /index.html   200

## README.md
- # Heftin Academy — Frontend  ·L1
- ## GitHub  ·L9
- ## Git workflow (required)  ·L16
- ## Setup  ·L32
- ## Scripts  ·L48
- ## Product (what we will build)  ·L62
- ## Rights (Sprint 2)  ·L66

## src/App.tsx
- function App() {  ·L4

## src/auth.css
- .legacy-auth-page,

## src/components/auth/.gitkeep
- (empty)

## src/components/auth/PasswordReminder.tsx
- export function PasswordReminder() {  ·L9

## src/components/auth/ProtectedRoute.tsx
- type ProtectedRouteProps = {  ·L12
- export function ProtectedRoute({  ·L21
- const location = useLocation()  ·L30
- const navigate = useNavigate()  ·L31
- const returnTo = `${location.pathname}${location.search}${location.hash}`  ·L42
- const passwordChangeDue = getPasswordChangeState(user) === 'overdue'  ·L52
- const isOrgAdminBypass = allowOrgAdmin && access.org_admin  ·L58
- const missingRequiredRight =  ·L59
- const blockedView = getBlockedView({  ·L66

## src/components/auth/PublicOnlyRoute.tsx
- export function PublicOnlyRoute() {  ·L6

## src/components/contact/ContactModal.tsx
- interface ContactModalProps {  ·L5
- export function ContactModal({  ·L11

## src/components/contact/ContactRequestForm.tsx
- const EXAM_FAMILIES = ['JEE', 'NEET', 'UPSC', 'SSC', 'Banking', 'State exams'] as const  ·L20
- type ContactRequestFormProps = {  ·L22
- function formFromLocation(initialCategory: ContactCategory): ContactInquiry {  ·L27
- const params = new URLSearchParams(window.location.search)  ·L28
- const requestedCategory = params.get('category')  ·L29
- const category = ['request_access', 'demo', 'support', 'general'].includes(requestedCategory ?? '')  ·L30
- export function ContactRequestForm({  ·L43
- function updateField<K extends keyof ContactInquiry>(field: K, value: ContactInquiry[K]) {  ·L75
- const next = { ...current }  ·L80
- function toggleExamFamily(exam: string) {  ·L87

## src/components/custom-modules/CustomModuleModal.tsx
- type CustomModuleModalProps = {  ·L23
- export function CustomModuleModal({  ·L30
- const isEdit = Boolean(customModule)  ·L38
- const isOrgAdmin = access.org_admin  ·L39
- const availableRights = useMemo(  ·L59
- const filteredRights = useMemo(() => {  ·L71
- const query = search.trim().toLowerCase()  ·L72
- const groupedRights = useMemo(() => {  ·L84
- const groups = new Map<string, RightOut[]>()  ·L85
- const key = right.level || 'General'  ·L88

## src/components/custom-modules/CustomModulesTable.tsx
- type CustomModulesTableProps = {  ·L24
- export function CustomModulesTable({  ·L34
- const moduleNames = new Map(  ·L43
- const pendingCount = module.pending_rights  ·L83
- const roleCount = module.used_by_roles  ·L84
- const attachedRoles = module.roles || []  ·L85

## src/components/custom-modules/PendingRightsReview.tsx
- type PendingRightsReviewProps = {  ·L22
- export function PendingRightsReview({  ·L29
- const isOrgAdmin = access.org_admin  ·L37
- const canApproveAdditions =  ·L39
- const availableRights = useMemo(  ·L49
- const restrictedRights = useMemo(  ·L60
- const hasRestrictedRights = restrictedRights.length > 0  ·L71
- const canSubmit =  ·L73
- async function loadPendingRights() {  ·L85
- const result = await customModuleService.getPendingRights(  ·L93

## src/components/dashboard/DashboardPrimitives.tsx
- export function WorkspaceHeader({  ·L6
- export function WorkspaceTabs<T extends string>({  ·L52
- const isActive = tab.id === active  ·L67
- export function MetricCard({  ·L100
- const body = (  ·L111
- export function SectionHeader({  ·L129
- export function StatusPill({  ·L149
- export function QuickLinkRow({  ·L170

## src/components/dashboard/FacultyDashboard.tsx
- type FacultyTab = 'mains' | 'prelims' | 'materials' | 'cohorts'  ·L47
- function emptyQuestion(subject: string): PrelimsQuestion {  ·L49
- export function FacultyDashboard() {  ·L60
- const rights = useMemo(() => user?.rights ?? [], [user?.rights])  ·L62
- const ceilingTier = getCeilingTier(rights, { subjects })  ·L63
- const canPublishTests = hasRight(RIGHTS.TESTS_PUBLISH)  ·L65
- const canEvaluate = canPublishTests || hasRight(RIGHTS.TESTS_VIEW)  ·L66
- const canViewMaterials = hasRight(RIGHTS.MATERIAL_VIEW) || canPublishTests  ·L67
- const canViewBatches = hasRight(RIGHTS.BATCHES_VIEW)  ·L68
- const load = useCallback(async () => {  ·L119

## src/components/dashboard/OrgAdminDashboard.tsx
- type OrgAdminTab = 'overview' | 'members' | 'roles' | 'cohorts'  ·L41
- export function OrgAdminDashboard() {  ·L43
- const rights = useMemo(() => user?.rights ?? [], [user?.rights])  ·L45
- const ceilingTier = getCeilingTier(rights, { subjects })  ·L46
- const canViewUsers = hasRight(RIGHTS.USERS_VIEW)  ·L48
- const canCreateUser = hasRight(RIGHTS.USERS_CREATE)  ·L49
- const canDeactivateUser = hasRight(RIGHTS.USERS_DEACTIVATE)  ·L50
- const canViewRoles = hasRight(RIGHTS.ROLES_VIEW)  ·L51
- const canViewDepartments = hasRight(RIGHTS.DEPARTMENTS_VIEW)  ·L52
- const canCreateDepartment = hasRight(RIGHTS.DEPARTMENTS_CREATE)  ·L53

## src/components/dashboard/StudentDashboard.tsx
- type StudentTab = 'exams' | 'materials' | 'performance'  ·L38
- function formatClock(totalSeconds: number): string {  ·L40
- const mins = Math.floor(totalSeconds / 60)  ·L41
- const secs = totalSeconds % 60  ·L42
- export function StudentDashboard() {  ·L46
- const rights = useMemo(() => user?.rights ?? [], [user?.rights])  ·L48
- const isIndividual = !user?.organization  ·L49
- const ceilingTier = isIndividual ? 'full' : getCeilingTier(rights, { subjects })  ·L50
- const canTakePrelims = hasRight(RIGHTS.TESTS_VIEW)  ·L52
- const canViewMaterials = hasRight(RIGHTS.MATERIAL_VIEW)  ·L53

## src/components/dashboard/SuperAdminDashboard.tsx
- type OrganizationOut,  ·L40
- type OrgType,  ·L41
- type SuperAdminTab = 'organizations' | 'leads' | 'catalog'  ·L44
- export function SuperAdminDashboard() {  ·L46
- const navigate = useNavigate()  ·L48
- const rights = useMemo(() => user?.rights ?? [], [user?.rights])  ·L49
- const canManagePlatform = hasAllRights([  ·L51
- const canManageOrgAccess = hasAllRights([  ·L55
- const canViewLeads = hasRight(RIGHTS.PLATFORM_LEADS_VIEW)  ·L61
- const canViewCatalog = hasRight(RIGHTS.PLATFORM_CATALOG_VIEW) || hasRight(RIGHTS.ROLES_VIEW)  ·L62

## src/components/extra-admin/ExtraAdminForm.tsx
- type ExtraAdminFormProps = {  ·L18
- const ADMIN_TYPES: {  ·L30
- export function ExtraAdminForm({  ·L39
- function handleSubmit(event: FormEvent<HTMLFormElement>) {  ·L59
- const technicalRoleName = slugifyRoleName(roleDisplayName)  ·L76
- const allowedModules = ceiling.items.filter(  ·L83
- const safeModules: RoleModuleIn[] = selectedModules.flatMap(  ·L91
- const module = allowedModules.find(  ·L100
- const validLevel = module?.levels.find(  ·L104
- const uniqueModules = safeModules.filter(  ·L125

## src/components/extra-admin/ExtraAdminRightsSelector.tsx
- type ExtraAdminRightsSelectorProps = {  ·L6
- export function ExtraAdminRightsSelector({  ·L13
- const availableModules = ceiling.items  ·L21
- function isSelected(moduleCode: string, levelCode: string) {  ·L37
- function toggleModule(moduleCode: string, levelCode: string) {  ·L46
- const exists = isSelected(moduleCode, levelCode)  ·L49
- const module = availableModules.find(  ·L66
- const validLevel = module?.levels.find(  ·L70
- const checked = isSelected(  ·L129

## src/components/roles/CeilingSummaryCard.tsx
- type CeilingSummaryCardProps = {  ·L5
- export function CeilingSummaryCard({  ·L10
- const dynamicRolesCount = roles.filter((role) => !role.is_system).length  ·L14
- const systemRolesCount = roles.filter((role) => role.is_system).length  ·L15
- const totalAssignedUsers = roles.reduce(  ·L17
- const isCeilingActive = ceilingRights.some((module) => module.is_active)  ·L22
- type SummaryItemProps = {  ·L90
- function SummaryItem({  ·L97

## src/components/roles/RoleModal.tsx
- type RoleModalProps = {  ·L25
- const ROLE_NAME_PATTERN = /^[a-z][a-z0-9_]*$/  ·L35
- export function RoleModal({  ·L37
- const isEdit = Boolean(role)  ·L67
- const availableModules = useMemo(  ·L69
- function getAudienceLevels(module: CeilingModule) {  ·L76
- const filteredModules = useMemo(() => {  ·L82
- const query = searchQuery.trim().toLowerCase()  ·L83
- const customModulesByParent = useMemo(() => {  ·L95
- const map = new Map<string, CustomModule[]>()  ·L96

## src/components/roles/RolesTable.tsx
- type RolesTableProps = {  ·L14
- function getAudienceBadge(audience: Role['audience']) {  ·L25
- export function RolesTable({  ·L37
- const totalCeiling = ceilingRights.length  ·L47
- const isSystemRole =  ·L84
- const assignedModules = role.modules?.length ?? 0  ·L87
- const percentage =  ·L88

## src/components/roles/ScopePicker.tsx
- export type ScopeMode = 'organization' | 'department' | 'batch'  ·L15
- type Department = {  ·L17
- type Batch = {  ·L22
- type ScopePickerProps = {  ·L28
- export function ScopePicker({  ·L35
- async function loadScopeOptions() {  ·L56
- const scopeType = value[0].type  ·L115
- function handleModeChange(nextMode: ScopeMode) {  ·L127
- function handleSelectionChange(  ·L139
- const alreadySelected = value.some(  ·L146

## src/components/ui/.gitkeep
- (empty)

## src/components/ui/Alert.tsx
- type AlertProps = HTMLAttributes<HTMLDivElement> & {  ·L5
- const variantClasses = {  ·L11
- export function Alert({  ·L18

## src/components/ui/AsyncState.tsx
- const STATE_COPY = {  ·L11
- const STATE_ICONS = {  ·L19
- export function AsyncState({  ·L27
- const Icon = STATE_ICONS[state]  ·L38
- const copy = STATE_COPY[state]  ·L39
- const isFailure = state === 'error' || state === 'forbidden' || state === 'notFound'  ·L40

## src/components/ui/Button.tsx
- type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {  ·L5
- const variantClasses = {  ·L11
- const sizeClasses = {  ·L19
- export function Button({  ·L25

## src/components/ui/Card.tsx
- type CardProps = HTMLAttributes<HTMLDivElement>  ·L5
- export function Card({ className, ...props }: CardProps) {  ·L7

## src/components/ui/CeilingNotice.tsx
- interface CeilingNoticeProps {  ·L7
- export function CeilingNotice({  ·L17

## src/components/ui/Checkbox.tsx
- type CheckboxProps = InputHTMLAttributes<HTMLInputElement>  ·L5
- export function Checkbox({ className,...props }: CheckboxProps) {  ·L7

## src/components/ui/ConfirmDialog.tsx
- type ConfirmDialogProps = {  ·L4
- export function ConfirmDialog({  ·L15

## src/components/ui/Dialog.tsx
- type ReactNode,  ·L6
- type DialogProps = {  ·L11
- function getFocusableElements(container: HTMLElement) {  ·L19
- export function Dialog({  ·L27
- const dialogRef = useRef<HTMLDivElement>(null)  ·L34
- const titleId = useId()  ·L35
- const previouslyFocused = document.activeElement as HTMLElement | null  ·L42
- const dialog = dialogRef.current  ·L43
- const focusableElements = getFocusableElements(dialog)  ·L49
- const firstFocusable = focusableElements[0]  ·L50

## src/components/ui/ErrorBoundary.tsx
- type Props = {  ·L7
- type State = {  ·L12
- export class ErrorBoundary extends Component<Props, State> {  ·L17

## src/components/ui/FormField.tsx
- type FormFieldProps = {  ·L4
- export function FormField({  ·L12

## src/components/ui/index.ts
- export { Alert } from './Alert'

## src/components/ui/Input.tsx
- type InputProps = InputHTMLAttributes<HTMLInputElement>  ·L4
- export function Input({ className, ...props }: InputProps) {  ·L6

## src/components/ui/Select.tsx
- type SelectProps = SelectHTMLAttributes<HTMLSelectElement>  ·L5
- export function Select({ className, children, ...props }: SelectProps) {  ·L7

## src/components/ui/Spinner.tsx
- type SpinnerProps = {  ·L4
- const sizeClasses = {  ·L9
- export function Spinner({  ·L15

## src/components/ui/Table.tsx
- export function Table({  ·L5
- export function TableHeader({  ·L19
- export function TableBody({  ·L34
- export function TableRow({  ·L46
- export function TableHead({  ·L61
- export function TableCell({  ·L76

## src/components/ui/Toast.tsx
- type ToastProps = {  ·L5
- export function Toast({  ·L15
- const timer = window.setTimeout(onClose, duration)  ·L29

## src/contexts/.gitkeep
- (empty)

## src/contexts/auth-context.ts
- export interface AuthContextValue {  ·L13
- export const AuthContext = createContext<AuthContextValue | undefined>(undefined)  ·L40

## src/contexts/AuthContext.tsx
- type AuthProviderProps = {  ·L24
- const DEFAULT_ACCESS: AuthAccess = {  ·L28
- function assertAccessToken(accessToken: unknown): asserts accessToken is string {  ·L35
- function collectRightCodes(session: AuthSessionData | null): Set<RightCode> {  ·L41
- const codes = new Set<RightCode>(session?.user.rights ?? [])  ·L42
- export function AuthProvider({ children }: AuthProviderProps) {  ·L51
- const lastSync = useRef(0)  ·L57
- const hasSession = Boolean(session)  ·L58
- const applySession = useCallback((rawSession: AuthSessionData) => {  ·L60
- const normalized = normalizeAuthSessionData(rawSession)  ·L61

## src/contexts/useAuth.ts
- export function useAuth() {  ·L4
- const context = useContext(AuthContext)  ·L5

## src/hooks/.gitkeep
- (empty)

## src/hooks/useApiState.ts
- export function useApiState(initialState: ApiStateKind = 'loading') {  ·L4
- const setLoading = useCallback(() => {  ·L7
- const setEmpty = useCallback(() => {  ·L11
- const setError = useCallback(() => {  ·L15
- const setForbidden = useCallback(() => {  ·L19
- const setNotFound = useCallback(() => {  ·L23
- const setFromError = useCallback((error: unknown) => {  ·L27

## src/index.css
- @import "tailwindcss";

## src/landing.css
- /* ---------- Fonts & tokens ---------- */

## src/layouts/.gitkeep
- (empty)

## src/layouts/AppLayout.tsx
- type AppLayoutProps = {  ·L14
- const PAGE_TITLES: Record<string, string> = {  ·L21
- export function AppLayout({  ·L47
- const location = useLocation()  ·L55
- const pageTitle =  ·L56
- const navigation = nav ?? <AppNavigation tone="brand" />  ·L63
- const brandTitle = access.heftin_admin ? 'Heftin Admin' : 'Heftin Academy'  ·L64
- const workspaceLabel = access.heftin_admin  ·L65
- const roleLabel = access.heftin_admin  ·L68
- const initials = (user?.full_name || user?.email || 'U')  ·L71

## src/layouts/AuthLayout.tsx
- export function AuthLayout() {  ·L4
- const cardClass = pathname === ROUTES.FORGOT_PASSWORD  ·L6

## src/lib/__tests__/api-state.test.ts
- const error = (status: number, data: unknown = {}) => ({ response: { status, data } })  ·L5

## src/lib/__tests__/auth-me.test.ts
- const mePayload = {  ·L13
- const session = normalizeAuthSessionData(mePayload);  ·L55
- const normalizedUser = normalizeSessionUser(mePayload);  ·L56
- const rawLogin = {  ·L71
- const loginEnvelope = normalizeLoginEnvelope(rawLogin);  ·L113
- const refreshed = normalizeAuthTokenResponse({  ·L121

## src/lib/__tests__/ceiling.test.ts
- const rawResponse = {  ·L19
- const parsed = parseCeilingResponse('org-123', rawResponse)  ·L30
- const mod = normalizeModule({  ·L51
- const inactiveMod = normalizeModule({  ·L64
- const orgAdminRights = [  ·L107
- const emptyCeiling = parseCeilingResponse('org-empty', {  ·L125
- const state = resolveCeilingState({  ·L131
- const tenantVisibleModules = [  ·L145
- const state = resolveCeilingState({  ·L150
- const fullModules = TENANT_CEILING_MODULES.map((meta) => ({  ·L178

## src/lib/__tests__/contact-form.test.ts
- const payload = toContactPayload({  ·L13
- const payload = toContactPayload({  ·L40
- const valid = {  ·L53

## src/lib/__tests__/custom-modules.test.ts
- function makeRight(  ·L11
- const orgAdminRights = new Set<string>()  ·L25
- const rights = [  ·L35
- const available = getAvailableCustomModuleRights({  ·L40
- const rights = [  ·L55
- const available = getAvailableCustomModuleRights({  ·L60
- const rights = [  ·L75
- const available = getAvailableCustomModuleRights({  ·L81
- const rights = [  ·L96
- const available = getAvailableCustomModuleRights({  ·L101

## src/lib/__tests__/dashboard-security.test.ts
- const studentAccess: AuthAccess = {  ·L10
- const facultyAccess: AuthAccess = {  ·L17
- const orgAdminAccess: AuthAccess = {  ·L24
- const platformAccess: AuthAccess = {  ·L31
- const nav = getVisibleNavItems([RIGHTS.TESTS_VIEW, RIGHTS.MATERIAL_VIEW], studentAccess)  ·L39
- const studentSidebarPaths = getSidebarGroups([RIGHTS.TESTS_VIEW], studentAccess)  ·L43
- const rights: RightCode[] = [  ·L51
- const paths = getVisibleNavItems(rights, orgAdminAccess).map((item) => item.to)  ·L58
- const orgSidebarPaths = getSidebarGroups(rights, orgAdminAccess)  ·L64
- const rights: RightCode[] = [  ·L72

## src/lib/__tests__/dashboard.test.ts
- const baseAccess: AuthAccess = {  ·L15
- const view = resolveDashboardView(  ·L23
- const view = resolveDashboardView(  ·L31
- const view = resolveDashboardView(  ·L39
- const view = resolveDashboardView(baseAccess, [  ·L47
- const questions: PrelimsQuestion[] = [  ·L56
- const result = scorePrelimsAttempt(questions, { q1: 0, q2: 0 }, 2, 0.66)  ·L62
- const missingBoth = validateMainsEvaluation({  ·L72
- const validWithoutKey = validateMainsEvaluation({  ·L83
- const missingQuestions = validatePrelimsExamInput({  ·L94

## src/lib/__tests__/navigation.test.ts
- const tenantAccess: AuthAccess = {  ·L8
- const platformAccess: AuthAccess = {  ·L15
- function paths(rights: RightCode[], access: AuthAccess = tenantAccess) {  ·L22
- const visible = paths([  ·L36
- const visible = paths([  ·L52

## src/lib/__tests__/pagination.test.ts
- const pages = [[1, 2], [3, 4], [5]]  ·L7
- const result = await listAll(async (skip) => ({  ·L8
- const result = await listAll(async () => {  ·L17
- const result = await listAll(async () => {  ·L27
- const result = await listAll(async (skip) => {  ·L37

## src/lib/__tests__/password-change.test.ts
- const user = (due: string | null, must = true) => ({  ·L5
- const now = new Date('2026-12-03T10:00:00Z')  ·L16
- const now = new Date('2026-12-03T10:00:00Z')  ·L22
- const invalid = user('not-a-date')  ·L27

## src/lib/__tests__/platform-admin.test.ts
- type GroupedModuleEntry,  ·L8
- const responsePayload = {  ·L28
- const org = unwrapCreatedOrganization(responsePayload)  ·L48
- const catalogPayload = {  ·L54
- const items = extractCatalogModules(catalogPayload)  ·L62
- const grouped = resolveModuleGroups(items, null)  ·L65
- const err = new RevisionConflictError()  ·L77

## src/lib/__tests__/platform-ceiling.test.ts
- const createdOrganization = {  ·L12
- function moduleFixture(code: string, kind: string, isActive = true): PlatformModule {  ·L25
- const response = {  ·L40
- const modules = [  ·L67

## src/lib/__tests__/role-name.test.ts
- import assert from 'node:assert/strict'

## src/lib/__tests__/role-payload.test.ts
- const custom = { module: 'tests', level: null, custom_module_id: 'custom-1' }  ·L7
- const level = { module: 'users', level: 'manage', custom_module_id: null }  ·L8
- const existing = [{ module: 'tests', level: null, custom_module_id: 'custom-1' }]  ·L13
- const selections = [  ·L14

## src/lib/__tests__/route-access.test.ts
- import assert from 'node:assert/strict'

## src/lib/__tests__/session-resync.test.ts
- import assert from 'node:assert/strict'

## src/lib/__tests__/session-sync.test.ts
- const calls: string[] = []  ·L10
- const unregister = registerSessionSyncHandler(async () => {  ·L11
- const unregister = registerSessionSyncHandler(async () => {  ·L24

## src/lib/__tests__/user-integration.test.ts
- import assert from 'node:assert/strict'

## src/lib/academy-routes.ts
- export const ACADEMY_ROUTES = {  ·L1

## src/lib/api-response.ts
- export function unwrapApiData<T>(response: unknown): T {  ·L1
- export function extractPagedItems<T>(response: unknown): { total: number; items: T[] } {  ·L14
- const payload = unwrapApiData<unknown>(response)  ·L15
- const record = payload as { total?: unknown; items?: unknown }  ·L22
- const items = Array.isArray(record.items) ? (record.items as T[]) : []  ·L23
- const total = typeof record.total === 'number' ? record.total : items.length  ·L24

## src/lib/api-state.ts
- export type ApiStateKind = 'loading' | 'empty' | 'error' | 'forbidden' | 'notFound'  ·L1
- type ErrorResponse = {  ·L3
- function getErrorResponse(error: unknown): ErrorResponse | undefined {  ·L8
- const response = (error as { response?: unknown }).response  ·L11
- export function getApiStatus(error: unknown): number | undefined {  ·L17
- const status = getErrorResponse(error)?.status  ·L18
- export function getApiErrorCode(error: unknown): string | undefined {  ·L22
- const data = getErrorResponse(error)?.data  ·L23
- const body = data as Record<string, unknown>  ·L26
- const detail = body.detail  ·L29

## src/lib/auth-envelope.ts
- type LooseRecord = Record<string, unknown>;  ·L16
- function isRecord(value: unknown): value is LooseRecord {  ·L18
- function asStringArray(value: unknown): string[] {  ·L22
- function asRightGroups(value: unknown): AuthRightGroup[] {  ·L33
- function flattenGroupCodes(groups: AuthRightGroup[]): string[] {  ·L38
- const codes = new Set<string>()  ·L39
- export function extractRightCodes(value: unknown): string[] {  ·L52
- const directCodes = asStringArray(value)  ·L53
- function normalizeOrganization(value: unknown): AuthOrganization | null {  ·L58
- const id = typeof value.id === "string" ? value.id : "";  ·L60

## src/lib/axios.ts
- type AxiosError,  ·L2
- type AxiosInstance,  ·L3
- type InternalAxiosRequestConfig,  ·L4
- export interface AxiosRequestConfig {  ·L18
- type RetryableRequestConfig = InternalAxiosRequestConfig & {  ·L24
- type FlexibleRefreshResponse = Partial<RefreshResponse> & {  ·L30
- const api: AxiosInstance = axios.create({  ·L36
- const customConfig = config as InternalAxiosRequestConfig & {  ·L47
- const accessToken = getAccessToken()  ·L58
- const originalRequest = error.config as RetryableRequestConfig | undefined  ·L70

## src/lib/batches-loader.ts
- export async function loadBatchesWithOptionalDepartments<TBatch, TDepartment>({  ·L1
- const batches = await getBatches()  ·L8
- const departments = await getDepartments()  ·L11

## src/lib/constants.ts
- export const APP_NAME = 'Heftin Academy'  ·L2
- export const SIGNUP_URL = import.meta.env?.VITE_SIGNUP_URL  ·L3
- export const STORAGE_KEYS = {  ·L5
- export const SESSION_KEYS = {  ·L11
- export const ROUTES = {  ·L15

## src/lib/contact-form.ts
- export const CONTACT_LIMITS = {  ·L7
- export const EMPTY_CONTACT_INQUIRY: ContactInquiry = {  ·L22
- const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/  ·L39
- const PHONE_PATTERN = /^[0-9+()\-. ]*$/  ·L40
- export function validateContactInquiry(form: ContactInquiry): ContactFieldErrors {  ·L42
- const errors: ContactFieldErrors = {}  ·L43
- const name = form.name.trim()  ·L44
- const email = form.email.trim()  ·L45
- const phone = form.phone.trim()  ·L46
- const organization = form.organization.trim()  ·L47

## src/lib/custom-module-utils.ts
- export function normalizeCustomModuleAudience(  ·L5
- const audience = value.toLowerCase()  ·L8
- interface AvailableRightsOptions {  ·L17
- export function getAvailableCustomModuleRights({  ·L25
- interface ValidateRightsOptions {  ·L48
- export function validateCustomModuleRights({  ·L58
- const validCodes = new Set(  ·L79
- const payloadRights = selectedRights.filter((code) =>  ·L97

## src/lib/dashboard-view.ts
- const ORG_ADMIN_MANAGEMENT_RIGHTS: readonly RightCode[] = [  ·L14
- const FACULTY_STAFF_RIGHTS: readonly RightCode[] = [  ·L20
- export function resolveDashboardView(  ·L26
- const has = (code: RightCode) => rights.includes(code)  ·L34
- export function scorePrelimsAttempt(  ·L41
- const selected = answers[question.id]  ·L52
- const rawScore = correctCount * marksPerQuestion - incorrectCount * negativeMark  ·L62
- const score = Math.round(rawScore * 100) / 100  ·L63
- const maxScore = Math.round(questions.length * marksPerQuestion * 100) / 100  ·L64
- const attempted = correctCount + incorrectCount  ·L65

## src/lib/pagination.ts
- export async function listAll<T>(  ·L1
- const items: T[] = []  ·L5
- const seenPages = new Set<string>()  ·L6
- const page = await fetchPage(skip, pageSize)  ·L9
- const pageKey = JSON.stringify(page.items)  ·L11

## src/lib/password-change-sync.ts
- type PasswordChangeHandler = () => void  ·L1
- export function registerPasswordChangeHandler(next: PasswordChangeHandler) {  ·L5
- export function notifyPasswordChangeRequired() {  ·L12

## src/lib/password-change.ts
- export type PasswordChangeState = 'none' | 'reminder' | 'overdue'  ·L3
- export function getPasswordChangeState(  ·L5
- const due = Date.parse(user.password_change_due_at)  ·L10
- export function getPasswordChangeHoursLeft(  ·L15
- const due = Date.parse(user.password_change_due_at ?? '')  ·L19

## src/lib/platform-ceiling.ts
- export function createCeilingUpdatePayload(  ·L3
- export function getAvailableCeilingModules(  ·L13
- export function getRemovedModuleCodes(  ·L24
- const selected = new Set(selectedModules)  ·L28
- export function isRevisionConflict(error: unknown) {  ·L32
- const response = error.response  ·L37

## src/lib/rights.ts
- export const RIGHTS = {  ·L4
- export type CeilingTier = 'empty' | 'limited' | 'full'  ·L50
- export interface CeilingModuleMeta {  ·L52
- export const TENANT_CEILING_MODULES: readonly CeilingModuleMeta[] = [  ·L59
- export const ALL_TENANT_MODULE_CODES: readonly string[] = TENANT_CEILING_MODULES.map(  ·L76
- export const CEILING_MODULES = TENANT_CEILING_MODULES  ·L81
- export const ALL_MODULE_RIGHTS: readonly RightCode[] = [  ·L84
- export function hasRight(rights: readonly RightCode[], required: RightCode): boolean {  ·L95
- export function canManagePlatformCeilings(  ·L99
- export function extractTenantModuleCodesFromRights(rights: readonly RightCode[]): string[] {  ·L109

## src/lib/role-name.ts
- const RESERVED_ROLE_NAMES = new Set(['org_admin', 'heftin_admin', 'super_admin', 'platform_admin'])  ·L1
- export function slugifyRoleName(displayName: string): string {  ·L3
- const slug = displayName.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').replace(/^[^a-z]+/, '')  ·L4
- export function isReservedRoleName(name: string) {  ·L8

## src/lib/role-payload.ts
- export function buildRoleModulesPayload(  ·L3

## src/lib/route-access.ts
- export type BlockedView = 'empty' | 'forbidden'  ·L3
- export function getBlockedView({  ·L5

## src/lib/service-paths.ts
- export function userBasePath(orgId?: string): string {  ·L1
- export function roleBasePath(orgId?: string): string {  ·L5

## src/lib/session-resync.ts
- export function shouldResync(  ·L1

## src/lib/session-sync.ts
- type SessionSyncHandler = () => Promise<void>  ·L1
- export function registerSessionSyncHandler(handler: SessionSyncHandler) {  ·L5
- export async function syncSessionAfterRefresh() {  ·L15

## src/lib/storage.ts
- function getStoredValue(key: string) {  ·L4
- export function getAccessToken() {  ·L8
- export function getRefreshToken() {  ·L12
- export const getStoredAccessToken = getAccessToken  ·L16
- export const getStoredRefreshToken = getRefreshToken  ·L17
- export function isPersistentSession() {  ·L19
- export function setTokens(accessToken: string, refreshToken?: string, rememberMe?: boolean) {  ·L26
- const persistSession = rememberMe ?? Boolean(  ·L27
- const storage = persistSession ? localStorage : sessionStorage  ·L35
- export function setStoredTokens(tokens: AuthTokenResponse, rememberMe?: boolean) {  ·L40

## src/lib/user-role.ts
- export function getRoleAssignmentErrorMessage(  ·L1

## src/lib/utils.ts
- export function cn(...inputs: ClassValue[]) {  ·L4

## src/main.tsx
- import { StrictMode } from 'react'

## src/navigation/AppNavigation.tsx
- type AppNavigationProps = {  ·L6
- export function AppNavigation({  ·L12
- const groups = getSidebarGroups(user?.rights ?? [], access).map((group) => ({  ·L18
- const Icon = item.icon  ·L38

## src/navigation/navigation-items.ts
- export type NavItem = {  ·L26
- export type NavGroup = {  ·L37
- export const DASHBOARD_NAV_ITEM: NavItem = {  ·L42
- const NAV_ITEMS: NavItem[] = [  ·L48
- export function getVisibleNavItems(  ·L77
- const hasRight = (right: RightCode) => rights.includes(right)  ·L81
- const hasAllRights = (required: readonly RightCode[]) => required.every(hasRight)  ·L82
- const canAccessExtraAdmin = access.heftin_admin  ·L83
- export function getSidebarGroups(  ·L110
- const has = (code: RightCode) => rights.includes(code)  ·L114

## src/pages/AcademyAccessPage.tsx
- type AccessTab = 'roles' | 'users'  ·L13
- export function AcademyAccessPage() {  ·L15
- const selectedOrg = orgs.find((o) => o.id === selectedOrgId)  ·L38

## src/pages/ActivityPage.tsx
- export function ActivityPage() {  ·L19
- const filtered = useMemo(() => {  ·L24
- const q = search.trim().toLowerCase()  ·L25

## src/pages/AddAcademyPage.tsx
- function toSlug(value: string): string {  ·L21
- export function AddAcademyPage() {  ·L29
- const navigate = useNavigate()  ·L31
- function toggleModule(code: string) {  ·L70
- async function handleSubmit(event: FormEvent<HTMLFormElement>) {  ·L76
- const name = form.name.trim()  ·L81
- const slug = form.slug.trim()  ·L82
- const email = form.admin_email.trim()  ·L83
- const created = await organizationService.createOrg({  ·L96
- const nextName = e.target.value  ·L172

## src/pages/AnalyticsPage.tsx
- export function AnalyticsPage() {  ·L14
- const exams = useMemo(() => dashboardService.getPrelimsExams(), [])  ·L19
- const attempts = useMemo(() => dashboardService.getStudentAttemptHistory(), [])  ·L20
- const questions = useMemo(() => academyWorkspaceService.listQuestions(), [])  ·L21
- const requests = useMemo(() => academyWorkspaceService.listModuleRequests(), [])  ·L22
- const subjectStats = useMemo(() => computeSubjectAccuracy(attempts), [attempts])  ·L23
- function exportCsv() {  ·L34
- const rows = [  ·L35
- const csv = rows.map((r) => r.join(',')).join('\n')  ·L44
- const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })  ·L45

## src/pages/B2BServicesPage.tsx
- const organization: B2BOrganization = {  ·L4
- const batches: B2BBatch[] = [  ·L14
- const exams: B2BExam[] = [  ·L20
- const entitlements: B2BEntitlement[] = [  ·L26
- export function B2BServicesPage() {  ·L34
- function ServiceStat({ icon: Icon, value, label }: { icon: typeof Users; value: number; label: string }) {  ·L59

## src/pages/BatchesPage.tsx
- export function BatchesPage() {  ·L24
- const effectiveRights = user?.rights ?? []  ·L26
- const ceilingTier = getCeilingTier(effectiveRights, { subjects })  ·L27
- const canCreate = hasRight(RIGHTS.BATCHES_CREATE)  ·L28
- const canEdit = hasRight(RIGHTS.BATCHES_EDIT)  ·L29
- const canDeactivate = hasRight(RIGHTS.BATCHES_DEACTIVATE)  ·L30
- const loadData = useCallback(async () => {  ·L55
- const state = getApiState(error)  ·L75
- const filteredBatches = useMemo(() => {  ·L87
- const query = searchQuery.trim().toLowerCase()  ·L88

## src/pages/CatalogPage.tsx
- export function CatalogPage() {  ·L20
- const canEditCatalog = access.heftin_admin  ·L22
- const load = useCallback(async () => {  ·L40
- const result = await catalogService.listModules()  ·L44
- const merged = academyWorkspaceService.getCustomCatalog(result)  ·L45
- const filtered = useMemo(() => {  ·L58
- const query = search.trim().toLowerCase()  ·L59
- function handleAddRight(event: FormEvent<HTMLFormElement>) {  ·L69
- const next = modules.map((mod) => {  ·L73
- function handleRemoveRight(moduleCode: string, levelCode: string, code: string) {  ·L104

## src/pages/ChangePasswordPage.tsx
- export function ChangePasswordPage() {  ·L14
- const navigate = useNavigate()  ·L15
- const redirectTimerRef = useRef<number | null>(null)  ·L22
- async function handleSubmit(event: FormEvent<HTMLFormElement>) {  ·L32
- const reloadedUser = await reloadMe()  ·L47

## src/pages/ContactPage.tsx
- export function ContactPage() {  ·L6

## src/pages/CustomModulesPage.tsx
- function isCustomModuleInUseError(error: unknown): boolean {  ·L31
- const candidate = error as {  ·L34
- const data = candidate.response?.data  ·L44
- const detail = data?.detail  ·L45
- const errorCode =  ·L47
- export function CustomModulesPage() {  ·L57
- const effectiveRights = user?.rights ?? []  ·L59
- const ceilingTier = getCeilingTier(effectiveRights, { subjects })  ·L60
- const canCreate = hasRight(RIGHTS.CUSTOM_MODULES_CREATE)  ·L62
- const canEdit = hasRight(RIGHTS.CUSTOM_MODULES_EDIT)  ·L63

## src/pages/DashboardPage.tsx
- export function DashboardPage() {  ·L2745
- const view = resolveDashboardView(access, user.rights ?? [])  ·L2750

## src/pages/DepartmentsPage.tsx
- export function DepartmentsPage() {  ·L20
- const effectiveRights = user?.rights ?? []  ·L22
- const ceilingTier = getCeilingTier(effectiveRights, { subjects })  ·L23
- const canCreate = hasRight(RIGHTS.DEPARTMENTS_CREATE)  ·L24
- const canEdit = hasRight(RIGHTS.DEPARTMENTS_EDIT)  ·L25
- const canDeactivate = hasRight(RIGHTS.DEPARTMENTS_DEACTIVATE)  ·L26
- const loadDepartments = useCallback(async () => {  ·L46
- const result = await departmentService.getDepartments()  ·L51
- const state = getApiState(error)  ·L55
- const filteredDepartments = useMemo(() => {  ·L67

## src/pages/DesignSystemPage.tsx
- const COLOR_SWATCHES = [  ·L5
- const RADIUS_SWATCHES = [  ·L19
- const SPACING_SWATCHES = ['p-1', 'p-2', 'p-4', 'p-6', 'p-8', 'p-page']  ·L26
- export function DesignSystemPage() {  ·L28

## src/pages/ExamsPage.tsx
- const TEXTAREA_CLASS =  ·L30
- function newQuestion(subject: string): PrelimsQuestion {  ·L33
- export function ExamsPage() {  ·L44
- const navigate = useNavigate()  ·L46
- const canManage =  ·L47
- const bankMcqs = useMemo(  ·L68
- const filtered = useMemo(() => {  ·L73
- const q = search.trim().toLowerCase()  ·L74
- const matchesStatus = statusFilter === 'all' || exam.status === statusFilter  ·L76
- const matchesSearch =  ·L77

## src/pages/ExtraAdminPage.tsx
- type FormValues = {  ·L23
- type PendingUserCreation = {  ·L29
- export function ExtraAdminPage() {  ·L36
- const isHeftinAdmin = user?.access.heftin_admin === true  ·L40
- const isOrgAdmin =  ·L42
- const canViewOrganizations = hasRight(RIGHTS.PLATFORM_ORGS_VIEW)  ·L69
- const canCreateTenantRole =  ·L72
- const canCreateTenantUser =  ·L78
- const canCreatePlatformRole = hasRight(RIGHTS.PLATFORM_ROLES_EDIT)  ·L83
- const canCreatePlatformUser =  ·L86

## src/pages/ForgotPasswordPage.tsx
- export function ForgotPasswordPage() {  ·L10
- const previousTitle = document.title  ·L12
- async function handleSubmit(event: FormEvent<HTMLFormElement>) {  ·L26
- const errors = getFieldErrors(requestError)  ·L42

## src/pages/HomePage.tsx
- const SIGNUP_ROUTE = (ROUTES as Record<string, string>).SIGNUP || '/signup'  ·L8
- const REQUEST_ACCESS_ROUTE = (ROUTES as Record<string, string>).REQUEST_ACCESS || '/request-access'  ·L9
- const WORKSPACE_ROUTE = (ROUTES as Record<string, string>).WORKSPACE || ROUTES.DASHBOARD || '/dashboard'  ·L10
- interface ExamCardData {  ·L12
- const EXAM_CATALOG: ExamCardData[] = [  ·L25
- interface SimulationQuestion {  ·L76
- const SIMULATION_QUESTIONS: Record<'upsc' | 'ssc' | 'banking', SimulationQuestion> = {  ·L91
- interface FormulaStep {  ·L153
- const FORMULA_STEPS: FormulaStep[] = [  ·L163
- interface TimelineStage {  ·L205

## src/pages/landingImages.ts
- export const CATEGORY_THUMBNAILS: Record<string, string> = {  ·L1
- export const MOSAIC_IMAGES = {  ·L8
- export const BRAND_LOGO_SRC = '/images/logo.jpeg'  ·L14

## src/pages/LeadDetailPage.tsx
- type NormalizedLeadDetail = {  ·L18
- function normalizeDetail(raw: unknown): NormalizedLeadDetail | null {  ·L35
- const r = raw as Record<string, unknown>  ·L37
- const status: ContactStatus =  ·L40
- const outcome: ContactOutcome =  ·L42
- export function LeadDetailPage() {  ·L71
- const navigate = useNavigate()  ·L73
- const load = useCallback(async () => {  ·L84
- const raw = await contactService.getLead(leadId)  ·L92
- const normalized = normalizeDetail(raw)  ·L93

## src/pages/LeadsPage.tsx
- type LeadRow = {  ·L23
- function normalizeLead(raw: unknown): LeadRow | null {  ·L32
- const r = raw as Record<string, unknown>  ·L34
- const status =  ·L36
- export function LeadsPage() {  ·L53
- const load = useCallback(async () => {  ·L60
- const page = await contactService.listLeadsPage(  ·L64
- const normalized = page.items  ·L67
- const apiState = getApiState(err)  ·L73
- async function handleStatusChange(leadId: string, nextStatus: ContactStatus) {  ·L85

## src/pages/LoginPage.tsx
- type AccountType = 'organization' | 'individual'  ·L11
- type LoginRole = 'student' | 'individual' | 'faculty' | 'org_admin' | 'super_admin'  ·L12
- const LOGIN_ROLES: {  ·L14
- export function LoginPage() {  ·L58
- const navigate = useNavigate()  ·L59
- const location = useLocation()  ·L60
- const isDevAuth = developmentAuthService.isEnabled()  ·L63
- const roleParam = searchParams.get('role') as LoginRole | null  ·L65
- const currentRoleMeta = LOGIN_ROLES.find((r) => r.value === selectedRole) ?? LOGIN_ROLES[0]  ·L73
- function handleRoleChange(role: LoginRole) {  ·L97

## src/pages/ModuleRequestsPage.tsx
- export function ModuleRequestsPage() {  ·L27
- const isSuperAdmin = access.heftin_admin  ·L29
- function handleSubmitRequest(event: FormEvent<HTMLFormElement>) {  ·L52
- const mod = modules.find((m) => m.code === selectedModuleCode)  ·L55
- const created: ModuleRequestItem = {  ·L56
- async function handleDecision(decision: 'approved' | 'rejected') {  ·L82
- const ceiling = await organizationService.getCeiling(reviewing.orgId)  ·L89
- const nextModules = Array.from(new Set([...ceiling.modules, reviewing.moduleCode]))  ·L90
- const pendingCount = requests.filter((r) => r.status === 'pending').length  ·L120

## src/pages/NotFoundPage.tsx
- export function NotFoundPage() {  ·L4

## src/pages/OnboardingRequestPage.tsx
- export function OnboardingRequestPage() {  ·L6

## src/pages/OrgAdminPage.tsx
- export function OrgAdminPage() {  ·L18
- const rights = user?.rights ?? []  ·L20
- const subjects = user?.subjects ?? []  ·L21
- const orgId = extractOrganizationId(user?.organization)  ·L22
- const isPlatformCaller = canManagePlatformCeilings(rights, user?.access)  ·L23
- const orgTitle =  ·L79
- function StatCard({ label, value }: { label: string; value: string }) {  ·L188
- function ControlRow({  ·L197

## src/pages/OrganizationAccessPage.tsx
- type AccessTab = 'users' | 'roles'  ·L8
- export function OrganizationAccessPage() {  ·L10
- const location = useLocation()  ·L12
- const organizationName = (location.state as { organizationName?: string } | null)?.organizationName  ·L14

## src/pages/PlatformAdminsPage.tsx
- type PlatformAdminRecord,  ·L25
- const SCOPES: PlatformAdminRecord['scope'][] = [  ·L28
- export function PlatformAdminsPage() {  ·L35
- function openCreate() {  ·L48
- function openEdit(item: PlatformAdminRecord) {  ·L57
- function handleSave(event: FormEvent<HTMLFormElement>) {  ·L66
- const saved: PlatformAdminRecord = {  ·L70

## src/pages/PlatformPage.tsx
- type OrgType,  ·L41
- type OrganizationOut,  ·L42
- type OrgCreate,  ·L43
- type CeilingOut,  ·L44
- const UNTICK_WARNING_MESSAGE =  ·L50
- const REVISION_CONFLICT_MESSAGE =  ·L53
- export function PlatformPage() {  ·L56
- const navigate = useNavigate()  ·L58
- const isHeftinAdmin = access?.heftin_admin === true  ·L59
- const canManageOrganizationAccess = hasAllRights([  ·L60

## src/pages/QuestionBankPage.tsx
- type BankDifficulty,  ·L24
- type BankQuestion,  ·L25
- type BankQuestionType,  ·L26
- const TEXTAREA_CLASS =  ·L29
- function optionLetter(index: number): string {  ·L32
- export function QuestionBankPage() {  ·L36
- const filtered = useMemo(() => {  ·L59
- const q = search.trim().toLowerCase()  ·L60
- function openCreate() {  ·L73
- function openEdit(item: BankQuestion) {  ·L88

## src/pages/QuotasPage.tsx
- type AcademyQuotaRecord,  ·L21
- function pct(used: number, max: number): number {  ·L24
- export function QuotasPage() {  ·L29
- function handleSave(event: FormEvent<HTMLFormElement>) {  ·L37

## src/pages/ResetPasswordPage.tsx
- export function ResetPasswordPage() {  ·L10
- const token = searchParams.get('token') ?? ''  ·L12
- const previousTitle = document.title  ·L24
- async function handleSubmit(event: FormEvent<HTMLFormElement>) {  ·L31
- const errors = getFieldErrors(requestError)  ·L54

## src/pages/RolesPage.tsx
- type RoleTab = 'all' | 'custom' | 'system'  ·L21
- function isProtectedRole(role: Role) {  ·L23
- type RolesPageProps = {  ·L27
- export function RolesPage({ orgId, embedded = false }: RolesPageProps) {  ·L32
- const content = <RolesPageContent orgId={orgId} />  ·L33
- function RolesPageContent({ orgId }: Pick<RolesPageProps, 'orgId'>) {  ·L37
- const platformMode = Boolean(orgId)  ·L39
- const effectiveRights = user?.rights ?? []  ·L40
- const ceilingTier = platformMode ? 'full' : getCeilingTier(effectiveRights, { subjects })  ·L41
- const canCreateRole = hasRight(platformMode ? RIGHTS.PLATFORM_ROLES_EDIT : RIGHTS.ROLES_CREATE)  ·L43

## src/pages/SessionErrorPage.tsx
- export function SessionErrorPage() {  ·L13
- const navigate = useNavigate()  ·L15
- async function handleRetry() {  ·L18
- async function handleReturnToSignIn() {  ·L29

## src/pages/SettingsPage.tsx
- export function SettingsPage() {  ·L17
- const isAdmin = access.heftin_admin || access.org_admin  ·L19
- const isDemoMode = developmentAuthService.isAccessToken(getAccessToken())  ·L20
- function handleSave(event: FormEvent<HTMLFormElement>) {  ·L26
- function handleResetDemo() {  ·L39

## src/pages/SignupPage.tsx
- interface SignupPageProps {  ·L9
- export function SignupPage({  ·L13
- const navigate = useNavigate()  ·L16
- const urlMode = searchParams.get('mode') as  ·L19
- const activeInitialMode =  ·L25
- function clearErrors() {  ·L76
- function isValidEmail(value: string) {  ·L84
- async function handleInviteSubmit(  ·L88
- async function handleB2BSubmit(  ·L159
- const org = b2bOrgName.trim() || 'Your Organization'  ·L166

## src/pages/UsersPage.tsx
- type UsersPageProps = {  ·L33
- export function UsersPage({ orgId, embedded = false }: UsersPageProps) {  ·L38
- const content = <UsersPageContent orgId={orgId} />  ·L39
- function UsersPageContent({ orgId }: Pick<UsersPageProps, 'orgId'>) {  ·L43
- const platformMode = Boolean(orgId)  ·L45
- const canAssignOrgAdmin = access.org_admin || access.heftin_admin  ·L46
- const canCreate = hasRight(platformMode ? RIGHTS.PLATFORM_USERS_EDIT : RIGHTS.USERS_CREATE)  ·L47
- const canEdit = hasRight(platformMode ? RIGHTS.PLATFORM_USERS_EDIT : RIGHTS.USERS_EDIT)  ·L48
- const canAssignRole = hasRight(platformMode ? RIGHTS.PLATFORM_ROLES_ASSIGN : RIGHTS.ROLES_ASSIGN)  ·L49
- const canDeactivate = hasRight(platformMode ? RIGHTS.PLATFORM_USERS_EDIT : RIGHTS.USERS_DEACTIVATE)  ·L50

## src/routes/index.tsx
- function ExtraAdminRoute() {  ·L44
- const isSupportedAdmin = access.heftin_admin || access.org_admin  ·L46
- const requiredRights = access.heftin_admin  ·L47
- function PlatformAdminRoute({  ·L69
- const isPlatformAdmin = access?.heftin_admin === true  ·L77
- const resolvedRights = requiredRights ?? [  ·L78
- function AdminOnlyRoute({ children }: { children: React.ReactNode }) {  ·L90
- function StaffOrAdminRoute({ children }: { children: React.ReactNode }) {  ·L99
- const allowed =  ·L101
- function ExamsAccessRoute({ children }: { children: React.ReactNode }) {  ·L107

## src/services/.gitkeep
- (empty)

## src/services/academy-workspace.service.ts
- export type BankQuestionType = 'prelims_mcq' | 'mains_descriptive'  ·L3
- export type BankDifficulty = 'easy' | 'medium' | 'hard'  ·L4
- export interface BankQuestion {  ·L6
- export interface ModuleRequestItem {  ·L20
- export interface ActivityEntry {  ·L33
- export interface WorkspaceSettings {  ·L43
- export interface PlatformAdminRecord {  ·L53
- export interface AcademyQuotaRecord {  ·L63
- const KEYS = {  ·L77
- function read<T>(key: string, fallback: T): T {  ·L87

## src/services/auth.service.ts
- type GetMeOptions = {  ·L21
- export const authService = {  ·L25
- const developmentResponse = developmentAuthService.login(payload)  ·L27
- const refreshToken = payload?.refresh_token ?? getRefreshToken()  ·L40
- const developmentResponse = developmentAuthService.refresh(refreshToken)  ·L43
- const isDevelopmentSession = developmentAuthService.isAccessToken(getAccessToken())  ·L55
- const refreshToken = getRefreshToken()  ·L56
- const developmentSession = developmentAuthService.getMe(getAccessToken())  ·L70
- const newPassword = payload.new_password || payload.password || ''  ·L95

## src/services/b2b.service.ts
- export const b2bService = {  ·L5
- const notice = await contactService.getNotice()  ·L7
- const expectedStudents = payload.expectedLearners.match(/\d[\d,]*/)?.[0]?.replaceAll(',', '') ?? ''  ·L8

## src/services/batch.service.ts
- export type Batch = {  ·L6
- export type BatchInput = {  ·L13
- export const batchService = {  ·L18

## src/services/catalog.service.ts
- function isRecord(value: unknown): value is Record<string, unknown> {  ·L7
- export function extractCatalogModules(data: unknown): ModuleOut[] {  ·L11
- async function getApiClient() {  ·L26
- const mod = await import('@/lib/axios')  ·L27
- export const catalogService = {  ·L31
- const api = await getApiClient()  ·L33
- const items = extractCatalogModules(data)  ·L37
- const payload = isRecord(data) && isRecord(data.data) ? data.data : data  ·L38
- const api = await getApiClient()  ·L44
- const payload = isRecord(data) && isRecord(data.data) ? data.data : data  ·L48

## src/services/contact.service.ts
- export interface LeadPage {  ·L14
- function isDevSession(): boolean {  ·L19
- function isDemoAuthEnabled(): boolean {  ·L23
- export const contactService = {  ·L27
- const response = await api.post<ContactAccepted>('/contact/', payload, { skipAuth: true })  ·L33
- const page = await contactService.listLeadsPage(params)  ·L51

## src/services/custom-module.service.ts
- type ApiEnvelope<T> = {  ·L12
- type RawCustomModule = Omit<CustomModule, 'module'> & {  ·L16
- function unwrap<T>(response: T | ApiEnvelope<T>): T {  ·L20
- function normalizeCustomModule(value: unknown): CustomModule {  ·L32
- const item = value as RawCustomModule  ·L33
- function normalizeModuleList(response: unknown): CustomModule[] {  ·L44
- const payload = unwrap(response as ApiEnvelope<unknown>)  ·L45
- const record = payload as Record<string, unknown>  ·L52
- function normalizePendingRights(  ·L66
- const payload = unwrap(response as ApiEnvelope<unknown>)  ·L69

## src/services/dashboard-service.ts
- const MAINS_STORAGE_KEY = 'heftin_dashboard_mains_submissions_v1'  ·L23
- const PRELIMS_STORAGE_KEY = 'heftin_dashboard_prelims_results_v1'  ·L24
- function toLeadItem(raw: unknown): DashboardLeadItem | null {  ·L26
- const r = raw as Record<string, unknown>  ·L28
- const id = typeof r.id === 'string' ? r.id : ''  ·L29
- const DEFAULT_PRELIMS_EXAMS: PrelimsExam[] = [  ·L48
- const DEFAULT_STUDY_MATERIALS: StudyMaterialItem[] = [  ·L159
- const DEFAULT_MAINS_SUBMISSIONS: MainsSubmission[] = [  ·L201
- function loadStoredMains(): MainsSubmission[] {  ·L252
- const raw = sessionStorage.getItem(MAINS_STORAGE_KEY)  ·L254

## src/services/dashboard.service.ts
- const KEYS = {  ·L24
- function readStore<T>(key: string, fallback: T): T {  ·L35
- const raw = localStorage.getItem(key)  ·L37
- function writeStore(key: string, value: unknown) {  ·L45
- function toLeadItem(raw: unknown): DashboardLeadItem | null {  ·L53
- const r = raw as Record<string, unknown>  ·L55
- const id = typeof r.id === 'string' ? r.id : ''  ·L56
- const DEFAULT_PRELIMS_EXAMS: PrelimsExam[] = [  ·L75
- const DEFAULT_STUDY_MATERIALS: StudyMaterialItem[] = [  ·L186
- const DEFAULT_MAINS_SUBMISSIONS: MainsSubmission[] = [  ·L228

## src/services/department.service.ts
- export type Department = {  ·L6
- export type DepartmentInput = {  ·L12
- export const departmentService = {  ·L16

## src/services/dev/academy.mock.ts
- (empty)

## src/services/dev/organization.mock.ts
- const devCeilingByOrg: Record<string, CeilingOut> = {  ·L17
- export async function listOrgs(search?: string): Promise<OrganizationOut[]> {  ·L26
- const q = search?.trim().toLowerCase()  ·L27
- export async function getOrg(orgId: string): Promise<OrganizationOut> {  ·L37
- const org = devOrgsStore.find((item) => item.id === orgId)  ·L38
- export async function createOrg(payload: OrgCreate): Promise<OrganizationOut> {  ·L43
- const now = new Date().toISOString()  ·L44
- const id = `org-${Date.now()}`  ·L45
- const newOrg: OrganizationOut = {  ·L46
- const responseBody: CreateOrgResponse = {  ·L58

## src/services/dev/role.mock.ts
- const now = () => new Date().toISOString()  ·L11
- const INITIAL_DEVELOPMENT_ROLES: Role[] = [  ·L12
- function isProtectedRole(role: Role) { return role.is_system || role.name === 'org_admin' }  ·L30
- async function getExisting(id: string) {  ·L31
- const role = devRolesStore.find((item) => item.id === id)  ·L32
- export async function getRole(id: string) { return getExisting(id) }  ·L37
- export async function getOrganizationCeiling(): Promise<CeilingModule[]> { return [] }  ·L38
- export async function getRoles(): Promise<Role[]> { return [...devRolesStore] }  ·L39
- export async function createRole(payload: CreateRolePayload): Promise<Role> {  ·L41
- const timestamp = now()  ·L42

## src/services/dev/user.mock.ts
- export async function listUsers(params?: UserListParams): Promise<UserSummary[]> {  ·L54
- const q = params.search.toLowerCase()  ·L57
- export async function getUser(id: string): Promise<UserDetail> {  ·L71
- const user = devUsersStore.find((item) => item.id === id)  ·L72
- export async function createUser(payload: UserCreate): Promise<UserDetail> {  ·L77
- const newUser: UserDetail = {  ·L78
- export async function updateUser(id: string, payload: UserUpdate): Promise<UserDetail> {  ·L95
- const user = await getUser(id)  ·L96
- const updated = {  ·L97
- async function setStatus(id: string, status: 'active' | 'inactive'): Promise<UserDetail> {  ·L109

## src/services/development-auth.service.ts
- type DevelopmentAccount = {  ·L11
- const ACCESS_TOKEN_PREFIX = 'dev-access:'  ·L17
- const REFRESH_TOKEN_PREFIX = 'dev-refresh:'  ·L18
- const LOCAL_TEST_HOSTS = ['localhost', '127.0.0.1', '[::1]', '0.0.0.0']  ·L19
- const IS_LOCAL_DEVELOPMENT_BUILD = import.meta.env.DEV  ·L20
- const IS_FIREBASE_DEVELOPMENT_BUILD =  ·L21
- const IS_TEST_AUTH_BUILD =  ·L24
- function isEnabled() {  ·L29
- const currentHost = window.location.hostname.toLocaleLowerCase()  ·L32
- const configuredHosts = (import.meta.env.VITE_TEST_AUTH_ALLOWED_HOSTS ?? '')  ·L44

## src/services/extra-admin.service.ts
- export const extraAdminService = {  ·L13

## src/services/org-normalizers.ts
- export class RevisionConflictError extends Error {  ·L5
- export type GroupedModuleEntry = {  ·L17
- function isRecord(value: unknown): value is Record<string, unknown> {  ·L23
- export function unwrapPayload(raw: unknown): unknown {  ·L27
- function isOrganizationOut(value: unknown): value is OrganizationOut {  ·L34
- export function unwrapCreatedOrganization(data: unknown): OrganizationOut {  ·L43
- const root = isRecord(data) && isRecord(data.data) ? data.data : data  ·L44
- export function normalizeCreatedOrganization(raw: unknown): OrganizationOut {  ·L54
- const organization = unwrapCreatedOrganization(raw)  ·L55
- export function extractList<T>(data: unknown): T[] {  ·L74

## src/services/org.service.ts
- function isDevSession(): boolean {  ·L24
- export const orgService = {  ·L28

## src/services/organization.service.ts
- export function isRevisionConflictError(err: unknown): err is RevisionConflictError {  ·L19
- const data = err.response.data  ·L22
- const record = err as Record<string, unknown>  ·L26
- const responseData = record.response as Record<string, unknown> | undefined  ·L28
- const dataObj = responseData?.data as Record<string, unknown> | undefined  ·L29
- function isRecord(value: unknown): value is Record<string, unknown> {  ·L39
- function normalizeCeiling(data: unknown, fallbackRevision: number): CeilingOut {  ·L43
- const raw = isRecord(data) && isRecord(data.data) ? data.data : data  ·L44
- const record = isRecord(raw) ? raw : {}  ·L45
- const subjects = Array.isArray(record.subjects) ? (record.subjects as ModuleOut[]) : []  ·L46

## src/services/role.service.ts
- type RoleModulesResponse = {  ·L20
- type RoleScopesResponse = {  ·L29
- function unwrapData<T>(response: unknown): T {  ·L39
- function unwrapRoles(response: unknown): Role[] {  ·L52
- const payload = unwrapData<unknown>(response)  ·L53
- export const roleService = {  ·L72
- const mock = await import('./dev/role.mock')  ·L75
- const mock = await import('./dev/role.mock')  ·L83
- const response = unwrapData<OrganizationModulesResponse>(data)  ·L91
- const ceiling = response as OrganizationModulesResponse & {  ·L94

## src/services/user.service.ts
- export const userService = {  ·L16
- const mock = await import('./dev/user.mock')  ·L19
- const items = Array.isArray(data) ? data : Array.isArray(data.items) ? data.items : Array.isArray(data.data) ? data.data : []  ·L25
- const mock = await import('./dev/user.mock')  ·L32
- const mock = await import('./dev/user.mock')  ·L42
- const mock = await import('./dev/user.mock')  ·L52
- const mock = await import('./dev/user.mock')  ·L62
- const mock = await import('./dev/user.mock')  ·L72
- const payload: PasswordIn = { password }  ·L81
- const mock = await import('./dev/user.mock')  ·L83

## src/types/.gitkeep
- (empty)

## src/types/auth.ts
- export type RightCode = string  ·L1
- export interface AuthOrganization {  ·L3
- export interface AuthRole {  ·L11
- export interface AuthScope {  ·L19
- export interface AuthSubject {  ·L25
- export interface AuthAccess {  ·L31
- export interface AuthRightItem {  ·L38
- export interface AuthRightGroup {  ·L43
- export interface AuthUser {  ·L60
- export interface AuthTokenResponse {  ·L82

## src/types/b2b.ts
- export type B2BOrganization = {  ·L1
- export type B2BBatch = {  ·L11
- export type B2BExam = {  ·L20
- export type B2BEntitlement = {  ·L29
- export type B2BOnboardingRequest = {  ·L36

## src/types/catalog.ts
- export type RightBrief = {  ·L1
- export type LevelOut = {  ·L6
- export type ModuleOut = {  ·L14
- export type RightOut = {  ·L25
- export type CatalogFilterParams = {  ·L37

## src/types/contact.ts
- export type ContactCategory = 'request_access' | 'demo' | 'support' | 'general'  ·L1
- export type InquiryCategory = ContactCategory  ·L2
- export type OrganizationType = 'coaching' | 'school' | 'institute' | 'other'  ·L3
- export type ContactStatus = 'new' | 'contacted' | 'closed'  ·L4
- export type ContactOutcome = 'approved' | 'rejected' | 'none'  ·L5
- export interface ContactIn {  ·L7
- export interface ContactAccepted {  ·L27
- export interface ContactInquiry {  ·L32
- export type ContactResponse = ContactAccepted  ·L52
- export type ContactFieldErrors = Partial<Record<keyof ContactInquiry, string>>  ·L54

## src/types/custom-modules.ts
- export type CustomModuleAudience = 'staff' | 'student'  ·L8
- export type CustomModuleStatus = 'active' | 'inactive'  ·L10
- export interface CustomModuleRole {  ·L12
- export interface CustomModule {  ·L18
- export interface CustomModuleCreatePayload {  ·L35
- export interface CustomModuleUpdatePayload {  ·L43
- export interface CustomModuleRightsPayload {  ·L48
- export interface PendingRightsResponse {  ·L52
- export interface ReviewCustomModulePayload {  ·L57
- export interface CustomModuleListResponse {  ·L61

## src/types/dashboard.ts
- export type DashboardViewKind = 'super_admin' | 'org_admin' | 'faculty' | 'student'  ·L10
- export interface DashboardLeadItem {  ·L12
- export interface SuperAdminOverviewData {  ·L22
- export interface OrgAdminOverviewData {  ·L30
- export interface FacultyOverviewData {  ·L38
- export interface PrelimsQuestion {  ·L44
- export interface PrelimsExam {  ·L53
- export interface PrelimsExamInput {  ·L70
- export interface PrelimsAttemptResult {  ·L81
- export interface PrelimsAttemptRecord {  ·L90

## src/types/extra-admin.ts
- export type ExtraAdminType =  ·L1
- export type CeilingRight = {  ·L8
- export type CeilingLevel = {  ·L13
- export type CeilingModule = {  ·L21
- export type OrganizationCeiling = {  ·L33
- export type PlatformOrganizationCeiling = {  ·L39
- export type OrganizationListItem = {  ·L47
- export type OrganizationListResponse = {  ·L62
- export type RoleModuleIn =  ·L69
- export type RoleScopeIn = {  ·L81

## src/types/org.ts
- export type OrganizationRecord = {  ·L1
- export type ModuleRecord = {  ·L13
- export type CeilingModuleItem = {  ·L29
- export type OrganizationCeiling = {  ·L36

## src/types/organization.ts
- export type OrgType = 'coaching' | 'school' | 'institute'  ·L3
- export const ORG_TYPES: ReadonlyArray<{ value: OrgType; label: string }> = [  ·L5
- export type ModuleCounts = {  ·L11
- export type OrganizationOut = {  ·L16
- export type OrgAdminIn = {  ·L29
- export type OrgAdminOut = {  ·L37
- export type OrgCreate = {  ·L44
- export type CreateOrgResponse = {  ·L51
- export type CeilingIn = {  ·L56
- export type CeilingOut = {  ·L61

## src/types/rights.ts
- export type PlatformOrganization = {  ·L1
- export type PlatformModule = {  ·L7
- export type OrganizationCeiling = {  ·L27
- export type ReplaceOrganizationCeilingRequest = {  ·L33

## src/types/roles.ts
- export type RoleAudience = 'staff' | 'student'  ·L2
- export type ScopeType = 'department' | 'batch'  ·L4
- export type RoleScope = {  ·L6
- export type RoleScopeInput = RoleScope  ·L12
- export type ScopesIn = {  ·L14
- export type RoleModule = {  ·L18
- export type RoleModulesIn = {  ·L24
- export type CeilingRight = {  ·L28
- export type CeilingLevel = {  ·L33
- export type CeilingModule = {  ·L41

## src/types/user.ts
- export type UserStatus = 'active' | 'inactive' | 'suspended'  ·L1
- export type RoleBrief = {  ·L3
- export type UserSummary = {  ·L9
- export type UserDetail = {  ·L18
- export type UserCreate = {  ·L32
- export type UserUpdate = {  ·L41
- export type UserUpdateIn = UserUpdate  ·L48
- export type PasswordIn = {  ·L50
- export type PasswordSetIn = PasswordIn  ·L54
- export type UserRole = RoleBrief | null  ·L56

## src/vite-env.d.ts
- interface ImportMetaEnv {  ·L3
- interface ImportMeta {  ·L22

## tsconfig.app.json
- {

## tsconfig.json
- {

## tsconfig.node.json
- {

## vite.config.ts
- import path from 'node:path'
