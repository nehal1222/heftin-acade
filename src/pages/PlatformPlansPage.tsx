import { Fragment, useCallback, useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import {
  Plus,
  RefreshCw,
  Search,
  X,
  Layers,
  CheckCircle2,
  XCircle,
  Edit3,
} from 'lucide-react'

import { planService } from '@/services/plan.service'
import { useAuth } from '@/contexts/useAuth'
import { RIGHTS } from '@/lib/rights'
import { getErrorMessage, getFieldErrors } from '@/lib/axios'

import type {
  Plan,
  PlanPayload,
  PlanVersionPayload,
  FeatureLimits,
} from '@/types/plans'

type FormMode = 'create' | 'version' | null

type FeatureLimitForm = {
  max_students: string
  max_staff: string
  max_active_tests_per_month: string
  allowed_test_kinds: string
  allowed_exam_families: string
  max_proctoring_level: string
  max_storage_mb: string
  max_evaluated_answers_per_month: string
}

const EMPTY_FEATURE_LIMITS: FeatureLimitForm = {
  max_students: '',
  max_staff: '',
  max_active_tests_per_month: '',
  allowed_test_kinds: '',
  allowed_exam_families: '',
  max_proctoring_level: '',
  max_storage_mb: '',
  max_evaluated_answers_per_month: '',
}

const EMPTY_FORM = {
  name: '',
  code: '',
  audience: 'organization' as 'organization' | 'individual',
  price: '',
  currency: 'INR',
  moduleCodes: '',
  featureLimits: { ...EMPTY_FEATURE_LIMITS },
}

function toFeatureLimitForm(limits?: FeatureLimits | null): FeatureLimitForm {
  return {
    max_students: limits?.max_students == null ? '' : String(limits.max_students),
    max_staff: limits?.max_staff == null ? '' : String(limits.max_staff),
    max_active_tests_per_month:
      limits?.max_active_tests_per_month == null ? '' : String(limits.max_active_tests_per_month),
    allowed_test_kinds: (limits?.allowed_test_kinds ?? []).join(', '),
    allowed_exam_families: (limits?.allowed_exam_families ?? []).join(', '),
    max_proctoring_level: limits?.max_proctoring_level ?? '',
    max_storage_mb: limits?.max_storage_mb == null ? '' : String(limits.max_storage_mb),
    max_evaluated_answers_per_month:
      limits?.max_evaluated_answers_per_month == null
        ? ''
        : String(limits.max_evaluated_answers_per_month),
  }
}

const MAX_FEATURE_LIMIT = 1_000_000_000

function parseOptionalLimit(value: string, label: string): number | null | undefined {
  if (value.trim() === '') return undefined

  const parsed = Number(value)

  if (!Number.isInteger(parsed) || parsed < 0 || parsed > MAX_FEATURE_LIMIT) {
    throw new Error(
      `${label} must be a whole number between 0 and ${MAX_FEATURE_LIMIT.toLocaleString('en-IN')}.`,
    )
  }

  return parsed
}

function buildFeatureLimits(form: FeatureLimitForm): FeatureLimits {
  const limits: FeatureLimits = {}
  const numericFields: Array<[keyof FeatureLimits, string, string]> = [
    ['max_students', form.max_students, 'Maximum students'],
    ['max_staff', form.max_staff, 'Maximum staff'],
    ['max_active_tests_per_month', form.max_active_tests_per_month, 'Maximum active tests per month'],
    ['max_storage_mb', form.max_storage_mb, 'Maximum storage'],
    ['max_evaluated_answers_per_month', form.max_evaluated_answers_per_month, 'Maximum evaluated answers per month'],
  ]

  for (const [key, value, label] of numericFields) {
    const parsed = parseOptionalLimit(value, label)
    if (parsed !== undefined) {
      Object.assign(limits, { [key]: parsed })
    }
  }

  const testKinds = form.allowed_test_kinds
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
  const examFamilies = form.allowed_exam_families
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)

  const validTestKinds = ['sample', 'combined', 'mock']
  const invalidTestKinds = testKinds.filter((item) => !validTestKinds.includes(item))
  if (invalidTestKinds.length) {
    throw new Error(`Allowed test kinds must be: ${validTestKinds.join(', ')}.`)
  }
  if (testKinds.length > 10) {
    throw new Error('You can specify at most 10 allowed test kinds.')
  }
  if (examFamilies.length > 50) {
    throw new Error('You can specify at most 50 allowed exam families.')
  }
  const longExamFamilies = examFamilies.filter((item) => item.length > 50)

if (longExamFamilies.length > 0) {
  throw new Error(
    'Each allowed exam family must be 50 characters or fewer.',
  )
}
  if (testKinds.length) limits.allowed_test_kinds = testKinds
  if (examFamilies.length) limits.allowed_exam_families = examFamilies
  if (form.max_proctoring_level.trim()) {
    const validLevels = ['none', 'basic', 'strict', 'webcam']
    const level = form.max_proctoring_level.trim()
    if (!validLevels.includes(level)) {
      throw new Error(`Maximum proctoring level must be: ${validLevels.join(', ')}.`)
    }
    limits.max_proctoring_level = level
  }

  return limits
}

function formatPrice(price: number | null, currency: string) {
  if (price === null) return 'Free'

  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency,
  }).format(price / 100)
}

function formatDate(date: string) {
  return new Date(date).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

export function PlatformPlansPage() {
  const { hasRight } = useAuth()

  const canEdit = hasRight(RIGHTS.PLATFORM_PLANS_EDIT)

  const [plans, setPlans] = useState<Plan[]>([])
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)

  const [search, setSearch] = useState('')
  const [audience, setAudience] = useState('')
  const [status, setStatus] = useState('')

  const [formMode, setFormMode] = useState<FormMode>(null)
  const [selectedPlan, setSelectedPlan] = useState<Plan | null>(null)

  const [form, setForm] = useState(EMPTY_FORM)
  const [error, setError] = useState('')
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [success, setSuccess] = useState('')

  const groupedPlans = useMemo(() => {
    const groups = new Map<string, Plan[]>()
    for (const plan of plans) {
      const current = groups.get(plan.code) ?? []
      current.push(plan)
      groups.set(plan.code, current)
    }
    return Array.from(groups.entries())
      .map(([code, versions]) => ({
        code,
        versions: versions.sort((a, b) => b.version - a.version),
      }))
      .sort((a, b) => a.code.localeCompare(b.code))
  }, [plans])

  const loadPlans = useCallback(async () => {
    try {
      setLoading(true)
      setError('')

      const filters = {
        audience:
          audience === ''
            ? undefined
            : (audience as 'organization' | 'individual'),
        is_active:
          status === ''
            ? undefined
            : status === 'active',
        code: search.trim() || undefined,
      }
      const pageSize = 200
      const firstPage = await planService.list({
        ...filters,
        skip: 0,
        limit: pageSize,
      })
      const allPlans = [...(firstPage.items ?? [])]
      for (let skip = allPlans.length; skip < firstPage.total; skip += pageSize) {
        const page = await planService.list({
          ...filters,
          skip,
          limit: pageSize,
        })
        allPlans.push(...(page.items ?? []))
        if (!page.items?.length) break
      }
      setPlans(allPlans)
    } catch (err: unknown) {
      setError(getErrorMessage(err, 'Unable to load plans. Please try again.'))
    } finally {
      setLoading(false)
    }
  }, [audience, status, search])

  useEffect(() => {
    void loadPlans()
  }, [loadPlans])

  function openCreateForm() {
    setForm(EMPTY_FORM)
    setSelectedPlan(null)
    setFormMode('create')
    setError('')
    setFieldErrors({})
    setSuccess('')
  }

  function openVersionForm(plan: Plan) {
    setSelectedPlan(plan)

    setForm({
      name: plan.name,
      code: plan.code,
      audience: plan.audience,
      price:
        plan.price_minor === null
          ? ''
          : String(plan.price_minor / 100),
      currency: plan.currency,
      moduleCodes: plan.module_codes.join(', '),
      featureLimits: toFeatureLimitForm(plan.feature_limits),
    })

    setFormMode('version')
    setError('')
    setFieldErrors({})
    setSuccess('')
  }

  function closeForm() {
    setFormMode(null)
    setSelectedPlan(null)
    setError('')
    setFieldErrors({})
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (submitting) return

    setError('')
    setFieldErrors({})
    setSuccess('')

    const name = form.name.trim()
    const code = form.code.trim()
    const currency = form.currency.trim().toUpperCase()
    const moduleCodes = form.moduleCodes
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean)

    if (name.length < 2 || name.length > 80) {
      setError('Plan name must be between 2 and 80 characters.')
      return
    }

    if (formMode === 'create' && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(code)) {
      setError('Plan code must use lowercase letters, numbers and single hyphens only.')
      return
    }

    if (!/^[A-Z]{3}$/.test(currency)) {
      setError('Enter a valid 3-letter currency code, such as INR.')
      return
    }

    if (moduleCodes.length === 0) {
      setError('Enter at least one module code.')
      return
    }

    if (new Set(moduleCodes).size !== moduleCodes.length) {
      setError('Remove duplicate module codes.')
      return
    }

    let priceMinor: number | null
    if (form.price.trim() === '') {
      priceMinor = null
    } else {
      const price = Number(form.price)
      if (!Number.isFinite(price) || price < 0 || !/^\d+(?:\.\d{1,2})?$/.test(form.price.trim())) {
        setError('Enter a valid non-negative price with no more than 2 decimal places.')
        return
      }
      priceMinor = Math.round(price * 100)
    }

    let featureLimits: FeatureLimits
    try {
      featureLimits = buildFeatureLimits(form.featureLimits)
    } catch (err: unknown) {
      setError(getErrorMessage(err, 'Check the feature limit values.'))
      return
    }

    try {
      setSubmitting(true)

      if (formMode === 'create') {
        const payload: PlanPayload = {
          name,
          code,
          audience: form.audience,
          price_minor: priceMinor,
          currency,
          module_codes: moduleCodes,
          feature_limits: featureLimits,
        }

        await planService.create(payload)
        setSuccess('Plan created successfully.')
      } else if (formMode === 'version' && selectedPlan) {
        const payload: PlanVersionPayload = {
          name,
          price_minor: priceMinor,
          currency,
          module_codes: moduleCodes,
          feature_limits: featureLimits,
        }

        await planService.createVersion(selectedPlan.id, payload)
        setSuccess('New plan version created successfully.')
      }

      closeForm()
      await loadPlans()
    } catch (err: unknown) {
      const apiFieldErrors = getFieldErrors(err)
      const message = getErrorMessage(err, 'Unable to save the plan.')
      setFieldErrors(apiFieldErrors)
      // Duplicate plan codes are returned as HTTP 409 by the API.
      // Keep the modal and entered values intact, and attach the message to the code field.
      const statusCode = (err as { response?: { status?: number } })?.response?.status
      if (formMode === 'create' && statusCode === 409 && !apiFieldErrors.code) {
        setFieldErrors({ ...apiFieldErrors, code: message })
      }
      setError(message)
    } finally {
      setSubmitting(false)
    }
  }

  async function togglePlan(plan: Plan) {
    const action = plan.is_active ? 'deactivate' : 'activate'

    const confirmed = window.confirm(
      `Are you sure you want to ${action} "${plan.name}"?`,
    )

    if (!confirmed) return

    try {
      setError('')
      setSuccess('')

      if (plan.is_active) {
        await planService.deactivate(plan.id)
      } else {
        await planService.activate(plan.id)
      }

      setSuccess(`Plan ${action}d successfully.`)
      await loadPlans()
    } catch (err: unknown) {
      setError(getErrorMessage(err, `Unable to ${action} the plan. Please try again.`))
    }
  }

  return (
    <div className="min-h-full space-y-6 p-4 md:p-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2 text-sm text-gray-500">
            <Layers size={16} />
            Platform Administration
          </div>

          <h1 className="mt-2 text-2xl font-bold text-gray-900">
            Plans Management
          </h1>

          <p className="mt-1 text-sm text-gray-500">
            Create and manage subscription plans and their versions.
          </p>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => void loadPlans()}
            className="inline-flex items-center gap-2 rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
          >
            <RefreshCw size={16} />
            Refresh
          </button>

          {canEdit && (
            <button
              type="button"
              onClick={openCreateForm}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
            >
              <Plus size={17} />
              Create Plan
            </button>
          )}
        </div>
      </div>

      {/* Notifications */}
      {error && !formMode && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {success && (
        <div className="rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-700">
          {success}
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-col gap-3 rounded-xl border border-gray-200 bg-white p-4 md:flex-row">
        <div className="relative flex-1">
          <Search
            size={17}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
          />

          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search by plan code..."
            className="w-full rounded-lg border border-gray-300 py-2 pl-10 pr-3 text-sm outline-none focus:border-blue-500"
          />
        </div>

        <select
          value={audience}
          onChange={(event) => setAudience(event.target.value)}
          className="rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-blue-500"
        >
          <option value="">All audiences</option>
          <option value="organization">Organization</option>
          <option value="individual">Individual</option>
        </select>

        <select
          value={status}
          onChange={(event) => setStatus(event.target.value)}
          className="rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-blue-500"
        >
          <option value="">All statuses</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </select>
      </div>

      {/* Plans table */}
      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white">
        <div className="border-b border-gray-200 px-5 py-4">
          <h2 className="font-semibold text-gray-900">
            Subscription Plans
          </h2>

          <p className="mt-1 text-xs text-gray-500">
            {(plans ?? []).length} plans displayed
          </p>
        </div>

        {loading ? (
          <div className="p-12 text-center text-sm text-gray-500">
            Loading plans...
          </div>
        ) : (plans ?? []).length === 0 ? (
          <div className="p-12 text-center">
            <Layers className="mx-auto text-gray-300" size={36} />

            <p className="mt-3 font-medium text-gray-700">
              No plans found
            </p>

            <p className="mt-1 text-sm text-gray-500">
              Try changing your filters or create a new plan.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[850px] text-left text-sm">
              <thead className="bg-gray-50 text-xs uppercase text-gray-500">
                <tr>
                  <th className="px-5 py-3 font-semibold">Plan</th>
                  <th className="px-5 py-3 font-semibold">Audience</th>
                  <th className="px-5 py-3 font-semibold">Version</th>
                  <th className="px-5 py-3 font-semibold">Price</th>
                  <th className="px-5 py-3 font-semibold">Modules</th>
                  <th className="px-5 py-3 font-semibold">Status</th>
                  <th className="px-5 py-3 font-semibold">Created</th>
                  {canEdit && (
                    <th className="px-5 py-3 text-right font-semibold">
                      Actions
                    </th>
                  )}
                </tr>
              </thead>

              <tbody className="divide-y divide-gray-100">
                {groupedPlans.map((group) => (
                  <Fragment key={group.code}>
                    <tr className="bg-gray-50">
                      <td colSpan={canEdit ? 8 : 7} className="px-5 py-2 text-xs font-bold uppercase tracking-wide text-gray-500">
                        {group.code} · {group.versions.length} version{group.versions.length === 1 ? '' : 's'}
                      </td>
                    </tr>
                    {group.versions.map((plan, versionIndex) => (
                  <tr key={plan.id} className="hover:bg-gray-50">
                    <td className="px-5 py-4">
                      <p className="font-semibold text-gray-900">
                        {plan.name}
                      </p>
                      <p className="mt-1 text-xs text-gray-500">
                        {plan.code}
                        {versionIndex === 0 && (
                          <span className="ml-2 rounded-full bg-blue-50 px-2 py-0.5 font-semibold text-blue-700">
                            Latest
                          </span>
                        )}
                      </p>
                    </td>

                    <td className="px-5 py-4 capitalize text-gray-600">
                      {plan.audience}
                    </td>

                    <td className="px-5 py-4 text-gray-600">
                      <span className="font-medium">v{plan.version}</span>
                    </td>

                    <td className="px-5 py-4 font-medium text-gray-900">
                      {formatPrice(plan.price_minor, plan.currency)}
                    </td>

                    <td className="px-5 py-4 text-gray-600">
                      {plan.module_codes.length}
                    </td>

                    <td className="px-5 py-4">
                      {plan.is_active ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-green-50 px-2.5 py-1 text-xs font-medium text-green-700">
                          <CheckCircle2 size={13} />
                          Active
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-gray-100 px-2.5 py-1 text-xs font-medium text-gray-600">
                          <XCircle size={13} />
                          Inactive
                        </span>
                      )}
                    </td>

                    <td className="px-5 py-4 text-gray-500">
                      {formatDate(plan.created_at)}
                    </td>

                    {canEdit && (
                      <td className="px-5 py-4">
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => openVersionForm(plan)}
                            title="Create new version"
                            className="rounded-lg border border-gray-200 p-2 text-gray-600 hover:bg-gray-100"
                          >
                            <Edit3 size={15} />
                          </button>

                          <button
                            type="button"
                            onClick={() => void togglePlan(plan)}
                            className={`rounded-lg border px-3 py-2 text-xs font-medium ${
                              plan.is_active
                                ? 'border-red-200 text-red-600 hover:bg-red-50'
                                : 'border-green-200 text-green-700 hover:bg-green-50'
                            }`}
                          >
                            {plan.is_active ? 'Deactivate' : 'Activate'}
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                    ))}
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create / Version modal */}
      {formMode && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/40 p-4">
          <div className="my-6 w-full max-w-xl rounded-xl bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-gray-200 px-6 py-4">
              <div>
                <h2 className="text-lg font-semibold text-gray-900">
                  {formMode === 'create'
                    ? 'Create Subscription Plan'
                    : 'Create New Plan Version'}
                </h2>

                {selectedPlan && (
                  <p className="mt-1 text-xs text-gray-500">
                    {selectedPlan.code} · Current version v{selectedPlan.version}
                  </p>
                )}
              </div>

              <button
                type="button"
                onClick={closeForm}
                disabled={submitting}
                className="rounded-lg p-2 text-gray-500 hover:bg-gray-100 disabled:opacity-50"
              >
                <X size={19} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4 p-6">
              {error && (
                <div role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
                  {error}
                </div>
              )}
              {Object.keys(fieldErrors).length > 0 && (
                <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                  <p className="font-medium">Please review these fields:</p>
                  <ul className="mt-1 list-inside list-disc">
                    {Object.entries(fieldErrors).map(([field, message]) => (
                      <li key={field}>{field.replaceAll('_', ' ')}: {message}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">
                  Plan name *
                </label>

                <input
                  required
                  minLength={2}
                  maxLength={80}
                  value={form.name}
                  onChange={(event) =>
                    setForm({ ...form, name: event.target.value })
                  }
                  placeholder="Example: Premium Plan"
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-blue-500"
                />
              </div>

              {formMode === 'create' && (
                <>
                  <div>
                    <label className="mb-1 block text-sm font-medium text-gray-700">
                      Plan code *
                    </label>

                    <input
                      required
                      minLength={2}
                      maxLength={50}
                      pattern="[a-z0-9]+(-[a-z0-9]+)*"
                      value={form.code}
                      aria-invalid={Boolean(fieldErrors.code)}
                      aria-describedby={fieldErrors.code ? 'plan-code-error' : 'plan-code-help'}
                      onChange={(event) => {
                        setForm({ ...form, code: event.target.value })
                        setFieldErrors((current) => {
                          const next = { ...current }
                          delete next.code
                          return next
                        })
                      }}
                      placeholder="premium-plan"
                      className={`w-full rounded-lg border px-3 py-2 text-sm outline-none focus:border-blue-500 ${
                        fieldErrors.code ? 'border-red-500' : 'border-gray-300'
                      }`}
                    />
                    {fieldErrors.code && (
                      <p id="plan-code-error" role="alert" className="mt-1 text-xs text-red-600">
                        {fieldErrors.code}
                      </p>
                    )}
                    <p id="plan-code-help" className="mt-1 text-xs text-gray-500">
                      Lowercase letters, numbers and single hyphens only.
                    </p>
                  </div>

                  <div>
                    <label className="mb-1 block text-sm font-medium text-gray-700">
                      Audience *
                    </label>

                    <select
                      value={form.audience}
                      onChange={(event) =>
                        setForm({
                          ...form,
                          audience: event.target.value as
                            | 'organization'
                            | 'individual',
                        })
                      }
                      className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                    >
                      <option value="organization">Organization</option>
                      <option value="individual">Individual</option>
                    </select>
                  </div>
                </>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-sm font-medium text-gray-700">
                    Price
                  </label>

                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.price}
                    onChange={(event) =>
                      setForm({ ...form, price: event.target.value })
                    }
                    placeholder="0.00"
                    className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-sm font-medium text-gray-700">
                    Currency
                  </label>

                  <input
                    required
                    maxLength={3}
                    minLength={3}
                    pattern="[A-Za-z]{3}"
                    value={form.currency}
                    onChange={(event) =>
                      setForm({
                        ...form,
                        currency: event.target.value.toUpperCase(),
                      })
                    }
                    className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">
                  Module codes *
                </label>

                <textarea
                  required
                  value={form.moduleCodes}
                  onChange={(event) =>
                    setForm({ ...form, moduleCodes: event.target.value })
                  }
                  placeholder="tests, analytics, question-bank"
                  rows={3}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-blue-500"
                />

                <p className="mt-1 text-xs text-gray-500">
                  Separate module codes using commas.
                </p>
              </div>

              <section className="space-y-3 rounded-lg border border-gray-200 p-4">
                <div>
                  <h3 className="text-sm font-semibold text-gray-900">Feature limits</h3>
                  <p className="mt-1 text-xs text-gray-500">
                    Leave a field blank for no configured limit. Allowed values are comma-separated.
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {([
                    ['max_students', 'Maximum students'],
                    ['max_staff', 'Maximum staff'],
                    ['max_active_tests_per_month', 'Active tests per month'],
                    ['max_storage_mb', 'Storage (MB)'],
                    ['max_evaluated_answers_per_month', 'Evaluated answers per month'],
                  ] as const).map(([key, label]) => (
                    <label key={key} className="block text-sm font-medium text-gray-700">
                      {label}
                      <input
                        type="number"
                        min="0"
                        step="1"
                        value={form.featureLimits[key]}
                        onChange={(event) =>
                          setForm({
                            ...form,
                            featureLimits: {
                              ...form.featureLimits,
                              [key]: event.target.value,
                            },
                          })
                        }
                        placeholder="Unlimited"
                        className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-blue-500"
                      />
                    </label>
                  ))}

                  <label className="block text-sm font-medium text-gray-700">
                    Maximum proctoring level
                    <select
                      value={form.featureLimits.max_proctoring_level}
                      onChange={(event) =>
                        setForm({
                          ...form,
                          featureLimits: {
                            ...form.featureLimits,
                            max_proctoring_level: event.target.value,
                          },
                        })
                      }
                      className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-blue-500"
                    >
                      <option value="">Unlimited / not specified</option>
                      <option value="none">None</option>
                      <option value="basic">Basic</option>
                      <option value="strict">Strict</option>
                      <option value="webcam">Webcam</option>
                    </select>
                  </label>

                  <label className="block text-sm font-medium text-gray-700">
                    Allowed test kinds
                    <input
                      value={form.featureLimits.allowed_test_kinds}
                      onChange={(event) =>
                        setForm({
                          ...form,
                          featureLimits: {
                            ...form.featureLimits,
                            allowed_test_kinds: event.target.value,
                          },
                        })
                      }
                      placeholder="sample, combined, mock"
                      className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-blue-500"
                    />
                  </label>

                  <label className="block text-sm font-medium text-gray-700">
                    Allowed exam families
                    <input
                      value={form.featureLimits.allowed_exam_families}
                      onChange={(event) =>
                        setForm({
                          ...form,
                          featureLimits: {
                            ...form.featureLimits,
                            allowed_exam_families: event.target.value,
                          },
                        })
                      }
                      placeholder="e.g. upsc, state-psc"
                      className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-blue-500"
                    />
                  </label>
                </div>
              </section>

              <div className="flex justify-end gap-3 border-t border-gray-100 pt-4">
                <button
                  type="button"
                  onClick={closeForm}
                  disabled={submitting}
                  className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-lg bg-blue-600 px-5 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {submitting
                    ? 'Saving...'
                    : formMode === 'create'
                      ? 'Create Plan'
                      : 'Create Version'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}