import { useState, useEffect, useCallback, useMemo, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Plus,
  Pencil,
  RefreshCw,
  Building2,
  CheckCircle2,
  XCircle,
  Shield,
  Search,
  Trash2,
  X,
  AlertTriangle,
  Package,
} from 'lucide-react'
import { AppLayout } from '@/layouts/AppLayout'
import { Button } from '@/components/ui/Button'
import { Dialog } from '@/components/ui/Dialog'
import { FormField } from '@/components/ui/FormField'
import { Input } from '@/components/ui/Input'
import { Alert } from '@/components/ui/Alert'
import { Spinner } from '@/components/ui/Spinner'
import { AsyncState } from '@/components/ui/AsyncState'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/Table'
import {
  organizationService,
  isRevisionConflictError,
} from '@/services/organization.service'
import { catalogService } from '@/services/catalog.service'
import { moduleBundleService } from '@/services/module-bundle.service'
import { planService } from '@/services/plan.service'
import { resolveModuleGroups } from '@/services/org-normalizers'
import { getErrorMessage, getFieldErrors } from '@/lib/axios'
import {
  isValidIndianMobile,
  MOBILE_FORMAT_ERROR,
  MOBILE_FORMAT_HINT,
  normalizeIndianMobile,
} from '@/lib/mobile'
import { getApiState, type ApiStateKind } from '@/lib/api-state'
import { useAuth } from '@/contexts/useAuth'
import {
  isValidOrgSlug,
  ORG_SLUG_REGEX,
  ORG_TYPES,
  type OrgType,
  type OrganizationOut,
  type OrgCreate,
  type CeilingOut,
  type ApplyBundleMode,
} from '@/types/organization'
import type { ModuleOut } from '@/types/catalog'
import type { BundleOut } from '@/types/module-bundle'
import type { Plan, SubscriptionOut, FeatureLimits, SubscriptionPayload } from '@/types/plans'
import { ROUTES } from '@/lib/constants'
import { RIGHTS } from '@/lib/rights'

const UNTICK_WARNING_MESSAGE =
  'Unticking will remove this module from every role and custom module built on it.'

const REVISION_CONFLICT_MESSAGE =
  'Another admin updated this ceiling (409 revision_conflict). Reload the latest revision before saving.'

const MAX_FEATURE_LIMIT = 1_000_000_000
const ALLOWED_TEST_KINDS = ['sample', 'combined', 'mock'] as const
const ALLOWED_PROCTORING_LEVELS = ['none', 'basic', 'strict', 'webcam'] as const

export function PlatformPage() {
  const { access, hasAllRights, hasRight } = useAuth()
  const navigate = useNavigate()
  const isHeftinAdmin = access?.heftin_admin === true
  const canEditCeilings = hasRight(RIGHTS.PLATFORM_CEILINGS_EDIT)
  const canManageOrganizationAccess = hasAllRights([
    RIGHTS.PLATFORM_ORGS_VIEW,
    RIGHTS.PLATFORM_ROLES_EDIT,
    RIGHTS.PLATFORM_ROLES_ASSIGN,
    RIGHTS.PLATFORM_USERS_EDIT,
  ])

  const [activeBundles, setActiveBundles] = useState<BundleOut[]>([])
  const [bundleApplyMode, setBundleApplyMode] = useState<ApplyBundleMode>('replace')
  const [applyingBundleId, setApplyingBundleId] = useState<string | null>(null)
  const [saveAsBundleOpen, setSaveAsBundleOpen] = useState(false)
  const [saveBundleName, setSaveBundleName] = useState('')
  const [saveBundleDesc, setSaveBundleDesc] = useState('')
  const [savingAsBundle, setSavingAsBundle] = useState(false)

  const [orgs, setOrgs] = useState<OrganizationOut[]>([])
  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all')
  const [pendingDeactivateOrg, setPendingDeactivateOrg] = useState<OrganizationOut | null>(null)
  const [pendingDeleteOrg, setPendingDeleteOrg] = useState<OrganizationOut | null>(null)
  const [editingOrg, setEditingOrg] = useState<OrganizationOut | null>(null)
  const [editForm, setEditForm] = useState<{ name: string; slug: string; org_type: OrgType }>({
    name: '',
    slug: '',
    org_type: 'coaching',
  })
  const [editLoading, setEditLoading] = useState(false)
  const [editError, setEditError] = useState<string | null>(null)
  const [modules, setModules] = useState<ModuleOut[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [pageError, setPageError] = useState<string | null>(null)
  const [apiState, setApiState] = useState<ApiStateKind>('loading')
  const [actionSuccess, setActionSuccess] = useState<string | null>(null)

  // Plan and subscription assignment
  const [subscriptionOrg, setSubscriptionOrg] = useState<OrganizationOut | null>(null)
  const [availablePlans, setAvailablePlans] = useState<Plan[]>([])
  const [currentSubscription, setCurrentSubscription] = useState<SubscriptionOut | null>(null)
  const [selectedPlanId, setSelectedPlanId] = useState('')
  const [subscriptionNotes, setSubscriptionNotes] = useState('')
  const [subscriptionEndsAt, setSubscriptionEndsAt] = useState('')
  const [subscriptionOverrides, setSubscriptionOverrides] = useState<{
    max_students: string
    max_staff: string
    max_active_tests_per_month: string
    allowed_test_kinds: string
    allowed_exam_families: string
    max_proctoring_level: string
    max_storage_mb: string
    max_evaluated_answers_per_month: string
  }>({
    max_students: '',
    max_staff: '',
    max_active_tests_per_month: '',
    allowed_test_kinds: '',
    allowed_exam_families: '',
    max_proctoring_level: '',
    max_storage_mb: '',
    max_evaluated_answers_per_month: '',
  })
  const [subscriptionLoading, setSubscriptionLoading] = useState(false)
  const [subscriptionSaving, setSubscriptionSaving] = useState(false)
  const [subscriptionError, setSubscriptionError] = useState<string | null>(null)
  const [subscriptionReviewOpen, setSubscriptionReviewOpen] = useState(false)

  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false)
  const [createForm, setCreateForm] = useState<{
    name: string
    slug: string
    org_type: OrgType
    admin_email: string
    admin_name: string
    admin_password: string
    admin_mobile: string
    admin_employee_id: string
  }>({
    name: '',
    slug: '',
    org_type: 'coaching',
    admin_email: '',
    admin_name: '',
    admin_password: '',
    admin_mobile: '',
    admin_employee_id: '',
  })
  const [createLoading, setCreateLoading] = useState(false)
  const [createReviewOpen, setCreateReviewOpen] = useState(false)
  const [createError, setCreateError] = useState<string | null>(null)
  const [createFieldErrors, setCreateFieldErrors] = useState<
    Record<string, string>
  >({})

  const [drawerOrg, setDrawerOrg] = useState<OrganizationOut | null>(null)
  const [ceilingData, setCeilingData] = useState<CeilingOut | null>(null)
  const [initialActiveModules, setInitialActiveModules] = useState<string[]>([])
  const [selectedModules, setSelectedModules] = useState<string[]>([])
  const [untickedActiveCodes, setUntickedActiveCodes] = useState<string[]>([])
  const [ceilingLoading, setCeilingLoading] = useState(false)
  const [ceilingSaving, setCeilingSaving] = useState(false)
  const [ceilingError, setCeilingError] = useState<string | null>(null)
  const [hasRevisionConflict, setHasRevisionConflict] = useState(false)

  const loadActiveBundles = useCallback(async () => {
    try {
      const items = await moduleBundleService.listAllBundles({ is_active: true })
      setActiveBundles(items)
    } catch {
      // Bundles remain optional if catalog view is restricted.
    }
  }, [])

  const loadData = useCallback(async () => {
    setIsLoading(true)
    setPageError(null)
    try {
      const [loadedOrgs, loadedModules] = await Promise.all([
        organizationService.listOrgs(),
        catalogService.listModules(),
      ])
      setOrgs(loadedOrgs)
      setModules(loadedModules)
      void loadActiveBundles()
      setApiState('empty')
    } catch (err) {
      const state = getApiState(err)
      setApiState(state)
      if (state !== 'forbidden') setPageError(getErrorMessage(err, 'Failed to load organizations.'))
    } finally {
      setIsLoading(false)
    }
  }, [loadActiveBundles])

  useEffect(() => {
    if (!isHeftinAdmin) {
      setIsLoading(false)
      return
    }
    void loadData()
  }, [isHeftinAdmin, loadData])


  const selectedSubscriptionPlan = useMemo(
    () => availablePlans.find((plan) => plan.id === selectedPlanId) ?? null,
    [availablePlans, selectedPlanId],
  )

  const currentSubscriptionPlan = useMemo(
    () => availablePlans.find((plan) => plan.id === currentSubscription?.plan.id) ?? null,
    [availablePlans, currentSubscription],
  )

  const subscriptionModuleChanges = useMemo(() => {
    const before = currentSubscriptionPlan?.module_codes ?? []
    const after = selectedSubscriptionPlan?.module_codes ?? []
    return {
      added: after.filter((code) => !before.includes(code)),
      removed: before.filter((code) => !after.includes(code)),
    }
  }, [currentSubscriptionPlan, selectedSubscriptionPlan])

  const subscriptionOverrideDiffs = useMemo(() => {
    const fields = [
      ['max_students', 'Maximum students'],
      ['max_staff', 'Maximum staff'],
      ['max_active_tests_per_month', 'Active tests per month'],
      ['allowed_test_kinds', 'Allowed test kinds'],
      ['allowed_exam_families', 'Allowed exam families'],
      ['max_proctoring_level', 'Maximum proctoring level'],
      ['max_storage_mb', 'Storage (MB)'],
      ['max_evaluated_answers_per_month', 'Evaluated answers per month'],
    ] as const
    return fields.map(([key, label]) => {
      const beforeValue = currentSubscription?.overrides?.[key]
      const rawAfter = subscriptionOverrides[key]
      const afterValue = rawAfter.trim()
        ? (key === 'allowed_test_kinds' || key === 'allowed_exam_families'
            ? rawAfter.split(',').map((item) => item.trim()).filter(Boolean).join(', ')
            : rawAfter.trim())
        : 'Plan default'
      const before = Array.isArray(beforeValue)
        ? beforeValue.join(', ')
        : beforeValue === undefined || beforeValue === null || beforeValue === ''
          ? 'Plan default'
          : String(beforeValue)
      return { label, before, after: afterValue, changed: before !== afterValue }
    }).filter((item) => item.changed)
  }, [currentSubscription, subscriptionOverrides])

  async function handleOpenSubscription(org: OrganizationOut) {
    setSubscriptionOrg(org)
    setSubscriptionLoading(true)
    setSubscriptionError(null)
    setSubscriptionReviewOpen(false)
    setCurrentSubscription(null)
    setAvailablePlans([])
    setSelectedPlanId('')
    setSubscriptionNotes('')
    setSubscriptionEndsAt('')
    setSubscriptionOverrides({
      max_students: '',
      max_staff: '',
      max_active_tests_per_month: '',
      allowed_test_kinds: '',
      allowed_exam_families: '',
      max_proctoring_level: '',
      max_storage_mb: '',
      max_evaluated_answers_per_month: '',
    })

    try {
      const [firstPage, subscription] = await Promise.all([
        planService.list({ audience: 'organization', skip: 0, limit: 200 }),
        planService.getSubscription(org.id).catch((err: unknown) => {
          const status = (err as { response?: { status?: number } })?.response?.status
          if (status === 404) return null
          throw err
        }),
      ])

      // Load every plan version so the current assigned version and module
      // removals can be reviewed accurately, even for large plan catalogs.
      const allPlans = [...firstPage.items]
      while (allPlans.length < firstPage.total) {
        const nextPage = await planService.list({
          audience: 'organization',
          skip: allPlans.length,
          limit: 200,
        })
        if (nextPage.items.length === 0) break
        allPlans.push(...nextPage.items)
      }

      if (subscription && !allPlans.some((plan) => plan.id === subscription.plan.id)) {
        allPlans.push(await planService.getById(subscription.plan.id))
      }

      setAvailablePlans(allPlans)
      setCurrentSubscription(subscription)
      if (subscription) {
        setSelectedPlanId(subscription.plan.id)
        setSubscriptionNotes(subscription.notes ?? '')
        setSubscriptionEndsAt(
          subscription.ends_at ? subscription.ends_at.slice(0, 10) : '',
        )
        const overrides = subscription.overrides ?? {}
        setSubscriptionOverrides({
          max_students: String(overrides.max_students ?? ''),
          max_staff: String(overrides.max_staff ?? ''),
          max_active_tests_per_month: String(overrides.max_active_tests_per_month ?? ''),
          allowed_test_kinds: Array.isArray(overrides.allowed_test_kinds) ? overrides.allowed_test_kinds.join(', ') : '',
          allowed_exam_families: Array.isArray(overrides.allowed_exam_families) ? overrides.allowed_exam_families.join(', ') : '',
          max_proctoring_level: String(overrides.max_proctoring_level ?? ''),
          max_storage_mb: String(overrides.max_storage_mb ?? ''),
          max_evaluated_answers_per_month: String(overrides.max_evaluated_answers_per_month ?? ''),
        })
      } else if (allPlans.length > 0) {
        const firstActive = allPlans.find((plan) => plan.is_active)
        if (firstActive) setSelectedPlanId(firstActive.id)
      }
    } catch (err) {
      setSubscriptionError(getErrorMessage(err, 'Failed to load plans and subscription.'))
    } finally {
      setSubscriptionLoading(false)
    }
  }

  function buildSubscriptionPayload(): SubscriptionPayload | null {
    if (!selectedPlanId) {
      setSubscriptionError('Select a plan before continuing.')
      return null
    }

    const overrides: FeatureLimits = {}
    ;(
      ['max_students', 'max_staff', 'max_active_tests_per_month', 'max_storage_mb', 'max_evaluated_answers_per_month'] as const
    ).forEach((key) => {
      const value = subscriptionOverrides[key].trim()
      if (value !== '') {
        const parsed = Number(value)
        if (!Number.isInteger(parsed) || parsed < 0 || parsed > MAX_FEATURE_LIMIT) {
          throw new Error(
            `${key.replaceAll('_', ' ')} must be a whole number between 0 and ${MAX_FEATURE_LIMIT.toLocaleString('en-IN')}.`,
          )
        }
        overrides[key] = parsed
      }
    })

    ;(['allowed_test_kinds', 'allowed_exam_families'] as const).forEach((key) => {
      const value = subscriptionOverrides[key].trim()
      if (value !== '') {
        const entries = Array.from(new Set(value.split(',').map((item) => item.trim()).filter(Boolean)))
        if (entries.length === 0) {
          throw new Error(`${key.replaceAll('_', ' ')} must contain at least one value.`)
        }
        const maxItems = key === 'allowed_test_kinds' ? 10 : 50
        if (entries.length > maxItems) {
          throw new Error(`${key.replaceAll('_', ' ')} cannot contain more than ${maxItems} values.`)
        }
        if (key === 'allowed_exam_families') {
          const tooLong = entries.filter((item) => item.length > 50)
          if (tooLong.length) {
            throw new Error('Each allowed exam family must be 50 characters or fewer.')
          }
        }
        if (key === 'allowed_test_kinds') {
          const invalid = entries.filter((item) => !ALLOWED_TEST_KINDS.includes(item as typeof ALLOWED_TEST_KINDS[number]))
          if (invalid.length) {
            throw new Error(`Unsupported test kind(s): ${invalid.join(', ')}. Use ${ALLOWED_TEST_KINDS.join(', ')}.`)
          }
        }
        overrides[key] = entries
      }
    })

    if (subscriptionOverrides.max_proctoring_level.trim()) {
      const level = subscriptionOverrides.max_proctoring_level.trim()
      if (!ALLOWED_PROCTORING_LEVELS.includes(level as typeof ALLOWED_PROCTORING_LEVELS[number])) {
        throw new Error(`Maximum proctoring level must be one of: ${ALLOWED_PROCTORING_LEVELS.join(', ')}.`)
      }
      overrides.max_proctoring_level = level
    }

    return {
      plan_id: selectedPlanId,
      ends_at: subscriptionEndsAt ? new Date(`${subscriptionEndsAt}T23:59:59`).toISOString() : null,
      notes: subscriptionNotes.trim() || null,
      // An empty overrides object clears overrides and restores plan defaults.
      overrides: Object.keys(overrides).length > 0 ? overrides : null,
    }
  }

  function openSubscriptionReview() {
    setSubscriptionError(null)
    try {
      const payload = buildSubscriptionPayload()
      if (payload) setSubscriptionReviewOpen(true)
    } catch (err) {
      setSubscriptionError(err instanceof Error ? err.message : 'Check the override values.')
    }
  }

  async function confirmSubscriptionAssignment() {
    if (!subscriptionOrg) return
    setSubscriptionSaving(true)
    setSubscriptionError(null)
    try {
      const payload = buildSubscriptionPayload()
      if (!payload) return
      const updated = await planService.assignSubscription(subscriptionOrg.id, payload)
      setCurrentSubscription(updated)
      setSubscriptionReviewOpen(false)
      setActionSuccess(`Plan ${updated.plan.name} v${updated.plan.version} assigned to ${subscriptionOrg.name}.`)
      setSubscriptionOrg(null)
    } catch (err) {
      setSubscriptionError(getErrorMessage(err, 'Failed to assign subscription.'))
    } finally {
      setSubscriptionSaving(false)
    }
  }

  const filteredOrgs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return orgs.filter((org) => {
      if (statusFilter === 'active' && !org.is_active) return false
      if (statusFilter === 'inactive' && org.is_active) return false
      if (!q) return true
      return (
        org.name.toLowerCase().includes(q) ||
        org.slug.toLowerCase().includes(q) ||
        String(org.org_type).toLowerCase().includes(q) ||
        org.id.toLowerCase().includes(q)
      )
    })
  }, [orgs, searchQuery, statusFilter])

  const groupedModules = useMemo(
    () => resolveModuleGroups(modules, ceilingData),
    [modules, ceilingData],
  )

  const slugValid = isValidOrgSlug(createForm.slug)

  function handleCreateOrg(e: React.FormEvent) {
    e.preventDefault()
    const trimmedName = createForm.name.trim()
    const trimmedSlug = createForm.slug.trim()
    const trimmedEmail = createForm.admin_email.trim()

    if (!trimmedName || !trimmedSlug || !trimmedEmail || !createForm.admin_password.trim()) {
      setCreateError('Organization name, slug, admin email, and admin password are required.')
      return
    }

    if (!isValidOrgSlug(trimmedSlug)) {
      setCreateError(
        'Slug must match ^[a-z0-9]+(?:-[a-z0-9]+)*$ (lowercase letters, numbers, and single hyphens).',
      )
      return
    }

    if (!isValidIndianMobile(createForm.admin_mobile)) {
      setCreateFieldErrors({ mobile: MOBILE_FORMAT_ERROR })
      return
    }

    setCreateError(null)
    setCreateFieldErrors({})
    setCreateReviewOpen(true)
  }

  async function confirmCreateOrg() {
    const trimmedName = createForm.name.trim()
    const trimmedSlug = createForm.slug.trim()
    const trimmedEmail = createForm.admin_email.trim()

    setCreateLoading(true)
    setCreateError(null)
    setCreateFieldErrors({})

    try {
      const payload: OrgCreate = {
        name: trimmedName,
        slug: trimmedSlug,
        org_type: createForm.org_type,
        org_admin: {
          email: trimmedEmail,
          display_name: createForm.admin_name.trim() || `${trimmedName} Admin`,
          password: createForm.admin_password,
          mobile: normalizeIndianMobile(createForm.admin_mobile),
          employee_id: createForm.admin_employee_id.trim() || null,
        },
      }
      const created = await organizationService.createOrg(payload)
      setOrgs((prev) => [created, ...prev])
      setCreateReviewOpen(false)
      setIsCreateModalOpen(false)
      setCreateForm({
        name: '',
        slug: '',
        org_type: 'coaching',
        admin_email: '',
        admin_name: '',
        admin_password: '',
        admin_mobile: '',
        admin_employee_id: '',
      })
      setActionSuccess(`Organization ${created.name} created successfully.`)
    } catch (err) {
      setCreateReviewOpen(false)
      setCreateFieldErrors(getFieldErrors(err))
      setCreateError(getErrorMessage(err, 'Failed to create organization.'))
    } finally {
      setCreateLoading(false)
    }
  }

  const fetchCeilingForOrg = useCallback(async (orgId: string) => {
    setCeilingLoading(true)
    setCeilingError(null)
    setHasRevisionConflict(false)
    setUntickedActiveCodes([])
    try {
      const ceiling = await organizationService.getCeiling(orgId)
      const activeCodes = ceiling.modules || []
      setCeilingData(ceiling)
      setInitialActiveModules(activeCodes)
      setSelectedModules(activeCodes)
    } catch (err) {
      setCeilingError(getErrorMessage(err, 'Failed to load ceiling for this organization.'))
    } finally {
      setCeilingLoading(false)
    }
  }, [])

  async function handleOpenCeilingDrawer(org: OrganizationOut) {
    setDrawerOrg(org)
    await fetchCeilingForOrg(org.id)
  }

  function handleToggleModuleCode(code: string, checked: boolean) {
    setCeilingError(null)
    setSelectedModules((prev) => {
      const next = checked
        ? Array.from(new Set([...prev, code]))
        : prev.filter((item) => item !== code)

      const untickedFromInitial = initialActiveModules.filter(
        (activeCode) => !next.includes(activeCode),
      )
      setUntickedActiveCodes(untickedFromInitial)
      return next
    })
  }

  async function handleApplyCeilingBundle(bundle: BundleOut) {
    if (!drawerOrg || !ceilingData) return
    setApplyingBundleId(bundle.id)
    setCeilingError(null)
    setHasRevisionConflict(false)
    try {
      const nextExpectedRevision = ceilingData.revision
      const updated = await organizationService.applyBundle(drawerOrg.id, {
        bundle_id: bundle.id,
        expected_revision: nextExpectedRevision,
        mode: bundleApplyMode,
      })
      const resolvedRevision =
        typeof updated.revision === 'number' && updated.revision > nextExpectedRevision
          ? updated.revision
          : nextExpectedRevision + 1
      const normalizedUpdated: CeilingOut = {
        ...updated,
        revision: resolvedRevision,
      }
      setCeilingData(normalizedUpdated)
      setInitialActiveModules(normalizedUpdated.modules)
      setSelectedModules(normalizedUpdated.modules)
      setUntickedActiveCodes([])
      setOrgs((prev) =>
        prev.map((o) =>
          o.id === drawerOrg.id ? { ...o, ceiling_revision: resolvedRevision } : o,
        ),
      )
      setActionSuccess(
        `Applied bundle "${bundle.name}" (${bundleApplyMode}) to ${drawerOrg.name} (v${resolvedRevision}).`,
      )
    } catch (err) {
      if (isRevisionConflictError(err)) {
        setHasRevisionConflict(true)
        setCeilingError(REVISION_CONFLICT_MESSAGE)
      } else {
        setCeilingError(getErrorMessage(err, 'Failed to apply module bundle.'))
      }
    } finally {
      setApplyingBundleId(null)
    }
  }

  async function handleSaveCeilingAsBundle(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!drawerOrg || saveBundleName.trim().length < 2) return
    setSavingAsBundle(true)
    setCeilingError(null)
    try {
      const created = await moduleBundleService.bundleFromOrg(drawerOrg.id, {
        name: saveBundleName.trim(),
        description: saveBundleDesc.trim() || null,
      })
      setSaveAsBundleOpen(false)
      setSaveBundleName('')
      setSaveBundleDesc('')
      void loadActiveBundles()
      setActionSuccess(`Created bundle "${created.name}" from ${drawerOrg.name}'s ceiling.`)
    } catch (err) {
      setCeilingError(getErrorMessage(err, 'Failed to save ceiling as bundle.'))
    } finally {
      setSavingAsBundle(false)
    }
  }

  async function handleSaveCeiling() {
    if (!drawerOrg || !ceilingData) return
    setCeilingSaving(true)
    setCeilingError(null)
    setHasRevisionConflict(false)

    try {
      const nextExpectedRevision = ceilingData.revision
      const updated = await organizationService.replaceCeiling(drawerOrg.id, {
        expected_revision: nextExpectedRevision,
        modules: selectedModules,
      })
      const resolvedRevision =
        typeof updated.revision === 'number' && updated.revision > nextExpectedRevision
          ? updated.revision
          : nextExpectedRevision + 1

      const normalizedUpdated: CeilingOut = {
        ...updated,
        revision: resolvedRevision,
      }

      setCeilingData(normalizedUpdated)
      setInitialActiveModules(normalizedUpdated.modules)
      setUntickedActiveCodes([])
      setOrgs((prev) =>
        prev.map((o) =>
          o.id === drawerOrg.id
            ? { ...o, ceiling_revision: resolvedRevision }
            : o,
        ),
      )
      setDrawerOrg(null)
      setActionSuccess(
        `Ceiling updated for ${drawerOrg.name} (revision v${resolvedRevision}).`,
      )
    } catch (err) {
      if (isRevisionConflictError(err)) {
        setHasRevisionConflict(true)
        setCeilingError(REVISION_CONFLICT_MESSAGE)
      } else {
        setCeilingError(getErrorMessage(err, 'Failed to update organization ceiling.'))
      }
    } finally {
      setCeilingSaving(false)
    }
  }

  async function handleToggleOrgStatus(org: OrganizationOut) {
    try {
      const updated = org.is_active
        ? await organizationService.deactivateOrg(org.id)
        : await organizationService.activateOrg(org.id)
      setOrgs((prev) => prev.map((o) => (o.id === org.id ? updated : o)))
      setActionSuccess(
        `Organization ${org.name} ${updated.is_active ? 'activated' : 'deactivated'}.`,
      )
    } catch (err) {
      setPageError(getErrorMessage(err, 'Failed to update organization status.'))
    }
  }

  function openEditOrg(org: OrganizationOut) {
    setEditingOrg(org)
    setEditForm({ name: org.name, slug: org.slug, org_type: org.org_type })
    setEditError(null)
  }

  async function handleUpdateOrg(e: React.FormEvent) {
    e.preventDefault()
    if (!editingOrg) return
    const trimmedName = editForm.name.trim()
    const trimmedSlug = editForm.slug.trim()
    if (!trimmedName || !trimmedSlug) {
      setEditError('Organization name and slug are required.')
      return
    }
    if (!isValidOrgSlug(trimmedSlug)) {
      setEditError('Slug must use lowercase letters, numbers, and single hyphens.')
      return
    }
    setEditLoading(true)
    setEditError(null)
    try {
      const updated = await organizationService.updateOrg(editingOrg.id, {
        name: trimmedName,
        slug: trimmedSlug,
        org_type: editForm.org_type,
      })
      setOrgs((prev) => prev.map((o) => (o.id === updated.id ? updated : o)))
      setEditingOrg(null)
      setActionSuccess(`Organization "${updated.name}" updated.`)
    } catch (err) {
      setEditError(getErrorMessage(err, 'Failed to update organization.'))
    } finally {
      setEditLoading(false)
    }
  }

  async function handleDeleteOrg(org: OrganizationOut) {
    try {
      await organizationService.deleteOrg(org.id)
      setOrgs((prev) => prev.filter((o) => o.id !== org.id))
      setPendingDeleteOrg(null)
      setActionSuccess(`Organization "${org.name}" deleted.`)
    } catch (err) {
      setPageError(getErrorMessage(err, 'Failed to delete organization.'))
    }
  }

  if (!isHeftinAdmin) {
    return (
      <AppLayout>
        <AsyncState state="forbidden" />
      </AppLayout>
    )
  }

  if (apiState === 'forbidden') {
    return (
      <AppLayout>
        <AsyncState state="forbidden" />
      </AppLayout>
    )
  }

  return (
    <AppLayout>
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-semibold text-foreground-strong">
              Platform Administration
            </h1>
            <p className="mt-1 text-sm text-muted">
              Heftin Platform Admin dashboard: client organizations, tenant provisioning, and module ceilings.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="primary"
              size="sm"
              onClick={() => {
                setCreateError(null)
                setCreateFieldErrors({})
                setIsCreateModalOpen(true)
              }}
            >
              <Plus size={16} className="mr-1.5" />
              Create Organization
            </Button>
          </div>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:max-w-md">
            <Search
              size={15}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
            />
            <Input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search organizations by name, slug, or type..."
              aria-label="Search organizations"
              className="pl-9"
            />
          </div>

          <div className="flex items-center gap-1 rounded-control border border-border bg-surface p-1">
            {(['all', 'active', 'inactive'] as const).map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
                className={`rounded px-3 py-1.5 text-xs font-semibold capitalize transition-colors ${
                  statusFilter === status
                    ? 'bg-primary text-primary-foreground shadow-sm'
                    : 'text-muted hover:text-foreground'
                }`}
              >
                {status}
              </button>
            ))}
          </div>
        </div>

        {actionSuccess && (
          <Alert variant="success">
            <div className="flex items-center justify-between">
              <span>{actionSuccess}</span>
              <button
                type="button"
                onClick={() => setActionSuccess(null)}
                className="ml-4 font-semibold hover:opacity-80"
                aria-label="Dismiss success message"
              >
                ✕
              </button>
            </div>
          </Alert>
        )}

        {pageError && (
          <Alert variant="error">
            <div className="flex items-center justify-between">
              <span>{pageError}</span>
              <button
                type="button"
                onClick={() => setPageError(null)}
                className="ml-4 font-semibold hover:opacity-80"
                aria-label="Dismiss error message"
              >
                ✕
              </button>
            </div>
          </Alert>
        )}

        <div className="overflow-hidden rounded-lg border border-border bg-card shadow-sm">
          {isLoading ? (
            <div className="flex h-64 items-center justify-center">
              <Spinner size="md" />
            </div>
          ) : filteredOrgs.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <Building2 size={32} className="text-muted" />
              <p className="mt-2 text-sm font-semibold text-foreground-strong">
                {searchQuery.trim()
                  ? 'No matching organizations found'
                  : 'No organizations provisioned'}
              </p>
              <p className="mt-1 text-xs text-muted">
                {searchQuery.trim()
                  ? 'Try clearing or adjusting your search filter.'
                  : 'Create your first tenant client organization to get started.'}
              </p>
            </div>
          ) : (
            <Table className="min-w-[720px]">
              <TableHeader>
                <TableRow>
                  <TableHead>Organization</TableHead>
                  <TableHead>Slug</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Ceiling Revision</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredOrgs.map((org) => (
                  <TableRow key={org.id}>
                    <TableCell>
                      <div>
                        <p className="text-sm font-semibold text-foreground">
                          {org.name}
                        </p>
                        <p className="font-mono text-xs text-muted">{org.id}</p>
                      </div>
                    </TableCell>
                    <TableCell>
                      <span className="font-mono text-xs text-muted">{org.slug}</span>
                    </TableCell>
                    <TableCell>
                      <span className="inline-flex items-center rounded-full border border-border bg-surface px-2.5 py-0.5 text-xs font-semibold capitalize text-foreground">
                        {org.org_type}
                      </span>
                    </TableCell>
                    <TableCell>
                      <span className="font-mono text-xs text-foreground">
                        v{org.ceiling_revision}
                      </span>
                    </TableCell>
                    <TableCell>
                      <span
                        className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold ${
                          org.is_active
                            ? 'bg-emerald-500/10 text-emerald-600'
                            : 'bg-zinc-500/10 text-zinc-500'
                        }`}
                      >
                        {org.is_active ? 'Active' : 'Inactive'}
                      </span>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex flex-wrap items-center justify-end gap-3">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => openEditOrg(org)}
                        >
                          <Pencil size={13} className="mr-1.5" />
                          Edit
                        </Button>
                        {hasRight(RIGHTS.PLATFORM_PLANS_EDIT) && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => void handleOpenSubscription(org)}
                          >
                            <Package size={13} className="mr-1.5" />
                            Plan
                          </Button>
                        )}
                        {canManageOrganizationAccess && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => navigate(
                              ROUTES.PLATFORM_ORG_ACCESS.replace(':orgId', org.id),
                              { state: { organizationName: org.name } },
                            )}
                          >
                            Manage Twin
                          </Button>
                        )}
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() =>
                            org.is_active
                              ? setPendingDeactivateOrg(org)
                              : void handleToggleOrgStatus(org)
                          }
                          aria-label={
                            org.is_active
                              ? `Deactivate ${org.name}`
                              : `Activate ${org.name}`
                          }
                        >
                          {org.is_active ? (
                            <XCircle size={14} className="text-amber-600" />
                          ) : (
                            <CheckCircle2 size={14} className="text-emerald-600" />
                          )}
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="text-danger hover:bg-danger/10"
                          onClick={() => setPendingDeleteOrg(org)}
                          aria-label={`Delete ${org.name}`}
                        >
                          <Trash2 size={14} />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </div>
      </div>

      {isCreateModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="create-org-modal-title"
        >
          <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-xl border border-border bg-card p-6 shadow-xl">
            <h2
              id="create-org-modal-title"
              className="text-lg font-semibold text-foreground-strong"
            >
              Create Client Organization
            </h2>
            <p className="mt-1 text-xs text-muted">
              Provision a new organization and its initial Org Admin with temporary credentials.
            </p>

            {createError && (
              <div className="mt-4">
                <Alert variant="error">{createError}</Alert>
              </div>
            )}

            <form onSubmit={(e) => void handleCreateOrg(e)} className="mt-4 space-y-4">
              <div>
                <label className="text-xs font-semibold text-foreground">
                  Organization Name *
                </label>
                <Input
                  className="mt-1"
                  placeholder="e.g. Acme Civil Academy"
                  value={createForm.name}
                  onChange={(e) =>
                    setCreateForm((p) => ({ ...p, name: e.target.value }))
                  }
                  required
                />
                {createFieldErrors.name && (
                  <p className="mt-1 text-xs text-danger">{createFieldErrors.name}</p>
                )}
              </div>

              <div>
                <label className="text-xs font-semibold text-foreground">
                  Slug *
                </label>
                <Input
                  className="mt-1 font-mono"
                  placeholder="e.g. acme-civil-academy"
                  value={createForm.slug}
                  onChange={(e) =>
                    setCreateForm((p) => ({ ...p, slug: e.target.value }))
                  }
                  aria-invalid={createForm.slug.length > 0 && !slugValid}
                  required
                />
                <p
                  className={`mt-1 text-[11px] ${
                    createForm.slug.length > 0 && !slugValid
                      ? 'text-red-600'
                      : 'text-muted'
                  }`}
                >
                  Pattern: {ORG_SLUG_REGEX.source}
                </p>
                {createFieldErrors.slug && (
                  <p className="mt-1 text-xs text-danger">{createFieldErrors.slug}</p>
                )}
              </div>

              <div>
                <label className="text-xs font-semibold text-foreground">
                  Organization Type
                </label>
                <select
                  className="mt-1 w-full rounded-md border border-border bg-surface px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                  value={createForm.org_type}
                  onChange={(e) =>
                    setCreateForm((p) => ({
                      ...p,
                      org_type: e.target.value as OrgType,
                    }))
                  }
                >
                  {ORG_TYPES.map((t) => (
                    <option key={t.value} value={t.value}>
                      {t.label}
                    </option>
                  ))}
                </select>
                {createFieldErrors.org_type && (
                  <p className="mt-1 text-xs text-danger">{createFieldErrors.org_type}</p>
                )}
              </div>

              <div className="border-t border-border pt-3">
                <p className="text-xs font-semibold text-foreground-strong">
                  Initial Org Admin Account
                </p>
                <div className="mt-2 space-y-3">
                  <div>
                    <label className="text-xs font-semibold text-foreground">
                      Org Admin Display Name
                    </label>
                    <Input
                      className="mt-1"
                      placeholder="e.g. Priya Sharma"
                      value={createForm.admin_name}
                      onChange={(e) =>
                        setCreateForm((p) => ({ ...p, admin_name: e.target.value }))
                      }
                    />
                    {(createFieldErrors['org_admin.display_name'] ??
                      createFieldErrors.display_name) && (
                      <p className="mt-1 text-xs text-danger">
                        {createFieldErrors['org_admin.display_name'] ??
                          createFieldErrors.display_name}
                      </p>
                    )}
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-foreground">Mobile</label>
                    <Input
                      className="mt-1"
                      type="tel"
                      placeholder="+91 98100 10001"
                      value={createForm.admin_mobile}
                      onChange={(e) => {
                        const val = e.target.value
                        setCreateForm((p) => ({ ...p, admin_mobile: val }))
                        if (createFieldErrors.mobile || createFieldErrors['org_admin.mobile']) {
                          setCreateFieldErrors((prev) => ({
                            ...prev,
                            mobile: '',
                            'org_admin.mobile': '',
                          }))
                        }
                      }}
                    />
                    {(createFieldErrors['org_admin.mobile'] ??
                      createFieldErrors.mobile) ? (
                      <p className="mt-1 text-xs text-danger">
                        {createFieldErrors['org_admin.mobile'] ??
                          createFieldErrors.mobile}
                      </p>
                    ) : (
                      <p className="mt-1 text-[11px] text-muted">{MOBILE_FORMAT_HINT}</p>
                    )}
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-foreground">Employee ID</label>
                    <Input className="mt-1" value={createForm.admin_employee_id} onChange={(e) => setCreateForm((p) => ({ ...p, admin_employee_id: e.target.value }))} />
                    {(createFieldErrors['org_admin.employee_id'] ??
                      createFieldErrors.employee_id) && (
                      <p className="mt-1 text-xs text-danger">
                        {createFieldErrors['org_admin.employee_id'] ??
                          createFieldErrors.employee_id}
                      </p>
                    )}
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-foreground">
                      Org Admin Email *
                    </label>
                    <Input
                      type="email"
                      className="mt-1"
                      placeholder="admin@acme.edu"
                      value={createForm.admin_email}
                      onChange={(e) =>
                        setCreateForm((p) => ({ ...p, admin_email: e.target.value }))
                      }
                      required
                    />
                    {(createFieldErrors['org_admin.email'] ??
                      createFieldErrors.email) && (
                      <p className="mt-1 text-xs text-danger">
                        {createFieldErrors['org_admin.email'] ??
                          createFieldErrors.email}
                      </p>
                    )}
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-foreground">
                      Temporary Password *
                    </label>
                    <Input
                      type="password"
                      className="mt-1"
                      placeholder="Initial temporary password"
                      value={createForm.admin_password}
                      onChange={(e) =>
                        setCreateForm((p) => ({ ...p, admin_password: e.target.value }))
                      }
                      required
                    />
                    {(createFieldErrors['org_admin.password'] ??
                      createFieldErrors.password) && (
                      <p className="mt-1 text-xs text-danger">
                        {createFieldErrors['org_admin.password'] ??
                          createFieldErrors.password}
                      </p>
                    )}
                  </div>
                </div>
              </div>

              <div className="mt-6 flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setCreateReviewOpen(false)
                    setIsCreateModalOpen(false)
                  }}
                  disabled={createLoading}
                >
                  Cancel
                </Button>
                <Button type="submit" variant="primary" disabled={createLoading}>
                  {createLoading ? <Spinner size="sm" /> : 'Create Organization'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      <Dialog
        open={createReviewOpen}
        onClose={() => {
          if (!createLoading) setCreateReviewOpen(false)
        }}
        title="Review organization details"
        description="Recheck the academy and initial Org Admin details before creating."
        className="max-w-2xl"
      >
        <div className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-lg border border-border bg-surface p-4 space-y-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-primary">
                Organization Profile
              </p>
              <dl className="space-y-2.5">
                <div>
                  <dt className="text-xs font-medium text-muted">Organization name</dt>
                  <dd className="mt-0.5 text-base font-semibold text-foreground-strong">
                    {createForm.name.trim()}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-muted">Slug</dt>
                  <dd className="mt-0.5 font-mono text-sm font-medium text-foreground">
                    {createForm.slug.trim()}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-muted">Type</dt>
                  <dd className="mt-0.5 inline-flex rounded-full border border-primary/25 bg-primary-soft/30 px-2.5 py-0.5 text-xs font-semibold capitalize text-primary-dark">
                    {createForm.org_type}
                  </dd>
                </div>
              </dl>
            </div>

            <div className="rounded-lg border border-border bg-surface p-4 space-y-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-primary">
                Primary Org Admin
              </p>
              <dl className="space-y-2.5">
                <div>
                  <dt className="text-xs font-medium text-muted">Display name</dt>
                  <dd className="mt-0.5 text-base font-semibold text-foreground-strong">
                    {createForm.admin_name.trim() || `${createForm.name.trim()} Admin`}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-muted">Email address</dt>
                  <dd className="mt-0.5 break-all text-sm font-medium text-foreground">
                    {createForm.admin_email.trim()}
                  </dd>
                </div>
                <div className="flex flex-wrap gap-6">
                  <div>
                    <dt className="text-xs font-medium text-muted">Mobile</dt>
                    <dd className="mt-0.5 text-sm text-foreground">
                      {normalizeIndianMobile(createForm.admin_mobile) || 'Not provided'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs font-medium text-muted">Employee ID</dt>
                    <dd className="mt-0.5 text-sm text-foreground">
                      {createForm.admin_employee_id.trim() || 'Not provided'}
                    </dd>
                  </div>
                </div>
                <div>
                  <dt className="text-xs font-medium text-muted">Temporary password</dt>
                  <dd className="mt-0.5 font-mono text-sm text-foreground">
                    {'•'.repeat(Math.min(12, createForm.admin_password.length || 8))}
                  </dd>
                </div>
              </dl>
            </div>
          </div>

          <div className="flex flex-wrap justify-end gap-3 border-t border-border pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => setCreateReviewOpen(false)}
              disabled={createLoading}
            >
              Back to edit
            </Button>
            <Button
              type="button"
              onClick={() => void confirmCreateOrg()}
              loading={createLoading}
            >
              <CheckCircle2 size={16} className="mr-1.5" />
              Verify &amp; create
            </Button>
          </div>
        </div>
      </Dialog>

      {drawerOrg && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/40"
          role="dialog"
          aria-modal="true"
          aria-labelledby="ceiling-drawer-title"
        >
          <aside className="flex h-full w-full max-w-lg flex-col border-l border-border bg-card shadow-2xl">
            <div className="flex items-start justify-between border-b border-border px-6 py-4">
              <div>
                <h2
                  id="ceiling-drawer-title"
                  className="text-lg font-semibold text-foreground-strong"
                >
                  Module Ceiling: {drawerOrg.name}
                </h2>
                <p className="mt-0.5 text-xs text-muted">
                  Current revision: <span className="font-mono">v{ceilingData?.revision ?? drawerOrg.ceiling_revision}</span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOrg(null)}
                className="rounded-md p-1 text-muted hover:bg-surface hover:text-foreground"
                aria-label="Close module ceiling drawer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto px-6 py-4">
              {untickedActiveCodes.length > 0 && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-xs font-medium text-amber-900 dark:text-amber-200"
                >
                  <AlertTriangle size={16} className="mt-0.5 shrink-0 text-amber-600" />
                  <div>
                    <p className="font-semibold">{UNTICK_WARNING_MESSAGE}</p>
                    <p className="mt-0.5 font-mono text-[11px] opacity-85">
                      Unticked: {untickedActiveCodes.join(', ')}
                    </p>
                  </div>
                </div>
              )}

              {ceilingError && (
                <div className="space-y-2">
                  <Alert variant="error">{ceilingError}</Alert>
                  {hasRevisionConflict && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => void fetchCeilingForOrg(drawerOrg.id)}
                      disabled={ceilingLoading || ceilingSaving}
                    >
                      <RefreshCw size={14} className={ceilingLoading ? 'animate-spin' : ''} />
                      Reload Latest Revision
                    </Button>
                  )}
                </div>
              )}

              {ceilingLoading ? (
                <div className="flex h-48 items-center justify-center">
                  <Spinner size="md" />
                </div>
              ) : (
                <>
                  <section className="space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-muted">
                        Apply Module Bundle
                      </h3>
                      <div className="flex items-center gap-1 rounded-control border border-border bg-surface p-0.5 text-[11px]">
                        {(['replace', 'merge'] as const).map((mode) => (
                          <button
                            key={mode}
                            type="button"
                            onClick={() => setBundleApplyMode(mode)}
                            className={`rounded px-2 py-0.5 font-semibold capitalize ${
                              bundleApplyMode === mode
                                ? 'bg-primary text-primary-foreground'
                                : 'text-muted hover:text-foreground'
                            }`}
                          >
                            {mode}
                          </button>
                        ))}
                      </div>
                    </div>
                    {activeBundles.length === 0 ? (
                      <p className="rounded-md border border-border bg-surface px-3 py-2 text-xs text-muted">
                        No active module bundles found. Create bundles in the Module Bundles tab.
                      </p>
                    ) : (
                      <div className="grid grid-cols-2 gap-2">
                        {activeBundles.map((bundle) => (
                          <button
                            key={bundle.id}
                            type="button"
                            disabled={
                              Boolean(applyingBundleId) || ceilingSaving || hasRevisionConflict
                            }
                            onClick={() => void handleApplyCeilingBundle(bundle)}
                            className="rounded-md border border-border bg-surface px-2.5 py-2 text-left transition-colors hover:border-primary/60 hover:bg-primary-soft/20 disabled:opacity-50"
                          >
                            <p className="text-xs font-semibold text-foreground-strong">
                              {bundle.name}
                            </p>
                            <p className="font-mono text-[10px] text-primary">
                              {applyingBundleId === bundle.id
                                ? 'Applying...'
                                : `${bundle.modules.length} modules · ${bundleApplyMode}`}
                            </p>
                          </button>
                        ))}
                      </div>
                    )}
                  </section>

                  <section className="space-y-2">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-muted">
                      Subjects
                    </h3>
                    {groupedModules.subjects.length === 0 ? (
                      <p className="rounded-lg border border-border bg-surface px-3.5 py-2.5 text-xs text-muted">
                        No subject modules available from catalog.
                      </p>
                    ) : (
                      <div className="divide-y divide-border rounded-lg border border-border bg-surface">
                        {groupedModules.subjects.map((mod) => {
                          const checked = selectedModules.includes(mod.code)
                          return (
                            <label
                              key={mod.code}
                              className="flex cursor-pointer items-center justify-between px-3.5 py-2.5 hover:bg-card"
                            >
                              <div>
                                <p className="text-sm font-medium text-foreground">
                                  {mod.displayName}
                                </p>
                                <p className="font-mono text-[11px] text-muted">{mod.code}</p>
                              </div>
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={(e) =>
                                  handleToggleModuleCode(mod.code, e.target.checked)
                                }
                                className="h-4 w-4 rounded border-border text-primary focus:ring-primary"
                              />
                            </label>
                          )
                        })}
                      </div>
                    )}
                  </section>

                  <section className="space-y-2">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-muted">
                      Capabilities
                    </h3>
                    {groupedModules.capabilities.length === 0 ? (
                      <p className="rounded-lg border border-border bg-surface px-3.5 py-2.5 text-xs text-muted">
                        No capability modules available from catalog.
                      </p>
                    ) : (
                      <div className="divide-y divide-border rounded-lg border border-border bg-surface">
                        {groupedModules.capabilities.map((mod) => {
                          const checked = selectedModules.includes(mod.code)
                          return (
                            <label
                              key={mod.code}
                              className="flex cursor-pointer items-center justify-between px-3.5 py-2.5 hover:bg-card"
                            >
                              <div>
                                <p className="text-sm font-medium text-foreground">
                                  {mod.displayName}
                                </p>
                                <p className="font-mono text-[11px] text-muted">{mod.code}</p>
                              </div>
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={(e) =>
                                  handleToggleModuleCode(mod.code, e.target.checked)
                                }
                                className="h-4 w-4 rounded border-border text-primary focus:ring-primary"
                              />
                            </label>
                          )
                        })}
                      </div>
                    )}
                  </section>
                </>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border px-6 py-4">
              {canEditCeilings && drawerOrg && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setSaveBundleName(`${drawerOrg.name} Preset`)
                    setSaveBundleDesc('')
                    setSaveAsBundleOpen(true)
                  }}
                  disabled={ceilingSaving || ceilingLoading}
                >
                  <Package size={14} className="mr-1.5" />
                  Save as Bundle
                </Button>
              )}
              <div className="ml-auto flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setDrawerOrg(null)}
                  disabled={ceilingSaving}
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  onClick={() => void handleSaveCeiling()}
                  disabled={ceilingSaving || ceilingLoading || hasRevisionConflict}
                >
                  {ceilingSaving ? <Spinner size="sm" /> : 'Save Ceiling'}
                </Button>
              </div>
            </div>
          </aside>
        </div>
      )}

      <Dialog
        open={Boolean(subscriptionOrg)}
        onClose={() => !subscriptionSaving && setSubscriptionOrg(null)}
        title={subscriptionOrg ? `Plan & Subscription: ${subscriptionOrg.name}` : 'Plan & Subscription'}
        description="Assign an active organization plan and optionally set subscription limits."
        className="max-w-2xl"
      >
        <div className="space-y-4">
          {subscriptionError && <Alert variant="error">{subscriptionError}</Alert>}
          {subscriptionLoading ? (
            <div className="flex h-40 items-center justify-center"><Spinner size="md" /></div>
          ) : (
            <>
              <div>
                <label className="text-xs font-semibold text-foreground">Organization plan *</label>
                <select
                  value={selectedPlanId}
                  onChange={(e) => setSelectedPlanId(e.target.value)}
                  className="mt-1 w-full rounded-md border border-border bg-surface px-3 py-2 text-sm text-foreground"
                >
                  <option value="">Select a plan</option>
                  {availablePlans.map((plan) => (
                    <option key={plan.id} value={plan.id} disabled={!plan.is_active}>
                      {plan.name} · {plan.code} v{plan.version} {!plan.is_active ? '(Inactive)' : ''}
                    </option>
                  ))}
                </select>
                {availablePlans.length === 0 && (
                  <p className="mt-1 text-xs text-muted">No organization plans were returned by the API.</p>
                )}
              </div>

              {selectedSubscriptionPlan && (
                <div className="rounded-lg border border-border bg-surface p-3 text-xs">
                  <p className="font-semibold text-foreground">{selectedSubscriptionPlan.name} · v{selectedSubscriptionPlan.version}</p>
                  <p className="mt-1 text-muted">
                    {selectedSubscriptionPlan.module_codes.length} modules · {selectedSubscriptionPlan.currency} {(selectedSubscriptionPlan.price_minor ?? 0) / 100}
                  </p>
                  <p className="mt-1 font-mono text-muted">{selectedSubscriptionPlan.module_codes.join(', ') || 'No modules listed'}</p>
                </div>
              )}

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="text-xs font-semibold text-foreground">Subscription end date (optional)</label>
                  <Input type="date" value={subscriptionEndsAt} onChange={(e) => setSubscriptionEndsAt(e.target.value)} />
                </div>
                <div>
                  <label className="text-xs font-semibold text-foreground">Notes (optional)</label>
                  <Input value={subscriptionNotes} onChange={(e) => setSubscriptionNotes(e.target.value)} maxLength={1000} />
                </div>
              </div>

              <section className="space-y-2 rounded-lg border border-border p-3">
                <div>
                  <h3 className="text-sm font-semibold text-foreground">Limit overrides</h3>
                  <p className="text-xs text-muted">Leave blank to use the selected plan's default for that limit. Clearing all fields resets overrides to plan defaults.</p>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  {([
                    ['max_students', 'Maximum students', 'number'],
                    ['max_staff', 'Maximum staff', 'number'],
                    ['max_active_tests_per_month', 'Active tests per month', 'number'],
                    ['max_storage_mb', 'Storage (MB)', 'number'],
                    ['max_evaluated_answers_per_month', 'Evaluated answers per month', 'number'],
                    ['max_proctoring_level', 'Maximum proctoring level', 'text'],
                    ['allowed_test_kinds', 'Allowed test kinds (comma-separated)', 'text'],
                    ['allowed_exam_families', 'Allowed exam families (comma-separated)', 'text'],
                  ] as const).map(([key, label, inputType]) => (
                    <div key={key}>
                      <label className="text-xs font-medium text-foreground">{label}</label>
                      <Input
                        type={inputType}
                        min={inputType === 'number' ? '0' : undefined}
                        max={inputType === 'number' ? String(MAX_FEATURE_LIMIT) : undefined}
                        step={inputType === 'number' ? '1' : undefined}
                        value={subscriptionOverrides[key]}
                        onChange={(e) => setSubscriptionOverrides((prev) => ({ ...prev, [key]: e.target.value }))}
                        placeholder={
                          key === 'max_proctoring_level'
                            ? 'none, basic, strict, webcam'
                            : key === 'allowed_test_kinds'
                              ? 'sample, combined, mock'
                              : 'Use plan default'
                        }
                      />
                    </div>
                  ))}
                </div>
              </section>

              <div className="flex justify-end gap-2 border-t border-border pt-3">
                <Button type="button" variant="outline" onClick={() => setSubscriptionOrg(null)} disabled={subscriptionSaving}>Cancel</Button>
                <Button type="button" onClick={openSubscriptionReview} disabled={!selectedPlanId || subscriptionSaving}>Review assignment</Button>
              </div>
            </>
          )}
        </div>
      </Dialog>

      <Dialog
        open={subscriptionReviewOpen}
        onClose={() => !subscriptionSaving && setSubscriptionReviewOpen(false)}
        title="Review subscription change"
        description="Confirm the plan and module ceiling changes before assigning."
        className="max-w-xl"
      >
        <div className="space-y-4">
          {subscriptionError && <Alert variant="error">{subscriptionError}</Alert>}
          <div className="rounded-lg border border-border bg-surface p-3 text-sm">
            <p className="text-xs text-muted">New plan</p>
            <p className="font-semibold text-foreground">
              {selectedSubscriptionPlan ? `${selectedSubscriptionPlan.name} · v${selectedSubscriptionPlan.version}` : 'No plan selected'}
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-lg border border-emerald-500/30 p-3">
              <p className="text-xs font-semibold text-emerald-700">Modules added</p>
              <p className="mt-1 break-words text-sm">{subscriptionModuleChanges.added.join(', ') || 'None'}</p>
            </div>
            <div className="rounded-lg border border-amber-500/30 p-3">
              <p className="text-xs font-semibold text-amber-700">Modules removed</p>
              <p className="mt-1 break-words text-sm">{subscriptionModuleChanges.removed.join(', ') || 'None'}</p>
            </div>
          </div>
          {subscriptionModuleChanges.removed.length > 0 && (
            <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-xs font-medium text-amber-900 dark:text-amber-200">
              Removing modules can strip those modules from tenant roles and custom modules. Review this carefully before continuing.
            </div>
          )}
          <section className="space-y-2 rounded-lg border border-border p-3">
            <h3 className="text-sm font-semibold text-foreground">Override changes</h3>
            {subscriptionOverrideDiffs.length === 0 ? (
              <p className="text-xs text-muted">No override changes. Plan defaults will apply to omitted limits.</p>
            ) : (
              <div className="space-y-2">
                {subscriptionOverrideDiffs.map((item) => (
                  <div key={item.label} className="grid gap-1 border-b border-border pb-2 last:border-0 last:pb-0 sm:grid-cols-[1fr_1fr_1fr]">
                    <span className="text-xs font-medium text-foreground">{item.label}</span>
                    <span className="text-xs text-muted">Before: {item.before}</span>
                    <span className="text-xs text-foreground">After: {item.after}</span>
                  </div>
                ))}
              </div>
            )}
          </section>
          <p className="text-xs text-muted">
            The subscription assignment takes effect immediately. Any omitted limit overrides return to the selected plan defaults.
          </p>
          <div className="flex justify-end gap-2 border-t border-border pt-3">
            <Button type="button" variant="outline" onClick={() => setSubscriptionReviewOpen(false)} disabled={subscriptionSaving}>Back</Button>
            <Button type="button" onClick={() => void confirmSubscriptionAssignment()} loading={subscriptionSaving}>
              Confirm & assign
            </Button>
          </div>
        </div>
      </Dialog>

      <Dialog
        open={saveAsBundleOpen}
        onClose={() => !savingAsBundle && setSaveAsBundleOpen(false)}
        title="Save ceiling as module bundle"
        description={
          drawerOrg
            ? `Creates a reusable bundle from ${drawerOrg.name}'s current saved ceiling.`
            : undefined
        }
        className="max-w-md"
      >
        <form onSubmit={(e) => void handleSaveCeilingAsBundle(e)} className="space-y-4">
          <FormField label="Bundle name *" htmlFor="drawer-bundle-name">
            <Input
              id="drawer-bundle-name"
              value={saveBundleName}
              onChange={(e) => setSaveBundleName(e.target.value)}
              minLength={2}
              maxLength={80}
              required
            />
          </FormField>
          <FormField label="Description" htmlFor="drawer-bundle-desc">
            <Input
              id="drawer-bundle-desc"
              value={saveBundleDesc}
              onChange={(e) => setSaveBundleDesc(e.target.value)}
              maxLength={500}
            />
          </FormField>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setSaveAsBundleOpen(false)}
              disabled={savingAsBundle}
            >
              Cancel
            </Button>
            <Button type="submit" loading={savingAsBundle}>
              Create bundle
            </Button>
          </div>
        </form>
      </Dialog>

      <ConfirmDialog
        open={Boolean(pendingDeactivateOrg)}
        onClose={() => setPendingDeactivateOrg(null)}
        onConfirm={() => {
          if (pendingDeactivateOrg) {
            void handleToggleOrgStatus(pendingDeactivateOrg)
            setPendingDeactivateOrg(null)
          }
        }}
        title="Deactivate organization?"
        message={
          pendingDeactivateOrg
            ? `Deactivating "${pendingDeactivateOrg.name}" will pause tenant access for all its administrators, faculty, and learners until reactivated.`
            : ''
        }
        confirmText="Deactivate"
        confirmVariant="danger"
      />

      <ConfirmDialog
        open={Boolean(pendingDeleteOrg)}
        onClose={() => setPendingDeleteOrg(null)}
        onConfirm={() => {
          if (pendingDeleteOrg) {
            void handleDeleteOrg(pendingDeleteOrg)
          }
        }}
        title="Delete organization?"
        message={
          pendingDeleteOrg
            ? `Permanently delete "${pendingDeleteOrg.name}"? This removes the organization record and cannot be undone.`
            : ''
        }
        confirmText="Delete"
        confirmVariant="danger"
      />

      {editingOrg && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-org-modal-title"
        >
          <div className="w-full max-w-md rounded-xl border border-border bg-card p-6 shadow-xl">
            <h2
              id="edit-org-modal-title"
              className="text-lg font-semibold text-foreground-strong"
            >
              Edit Organization
            </h2>
            <p className="mt-1 text-xs text-muted">
              Update organization display name, URL slug, or institution type.
            </p>
            {editError && (
              <div className="mt-4">
                <Alert variant="error">{editError}</Alert>
              </div>
            )}
            <form onSubmit={(e) => void handleUpdateOrg(e)} className="mt-4 space-y-4">
              <div>
                <label className="text-xs font-semibold text-foreground">
                  Organization Name *
                </label>
                <Input
                  className="mt-1"
                  value={editForm.name}
                  onChange={(e) => setEditForm((p) => ({ ...p, name: e.target.value }))}
                  required
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-foreground">Slug *</label>
                <Input
                  className="mt-1 font-mono"
                  value={editForm.slug}
                  onChange={(e) => setEditForm((p) => ({ ...p, slug: e.target.value }))}
                  required
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-foreground">
                  Organization Type
                </label>
                <select
                  className="mt-1 w-full rounded-md border border-border bg-surface px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                  value={editForm.org_type}
                  onChange={(e) =>
                    setEditForm((p) => ({ ...p, org_type: e.target.value as OrgType }))
                  }
                >
                  {ORG_TYPES.map((t) => (
                    <option key={t.value} value={t.value}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setEditingOrg(null)}
                  disabled={editLoading}
                >
                  Cancel
                </Button>
                <Button type="submit" variant="primary" disabled={editLoading}>
                  {editLoading ? <Spinner size="sm" /> : 'Save Changes'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppLayout>
  )
}