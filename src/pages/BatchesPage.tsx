import { useCallback, useEffect, useMemo, useState } from 'react'
import { Plus, Search, RefreshCw, Pencil, Users, Trash2, X } from 'lucide-react'

import { AppLayout } from '@/layouts/AppLayout'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Alert } from '@/components/ui/Alert'
import { Spinner } from '@/components/ui/Spinner'
import { useAuth } from '@/contexts/useAuth'
import { RIGHTS } from '@/lib/rights'

import { batchService } from '@/services/batch.service'
import type { Batch } from '@/services/batch.service'
import { batchMembersService } from '@/services/batch-members.service'
import type { BatchMember } from '@/types/batch-members'
import { departmentService } from '@/services/department.service'
import type { Department } from '@/services/department.service'
import { getErrorMessage, getFieldErrors } from '@/lib/axios'
import { getApiState, type ApiStateKind } from '@/lib/api-state'
import { loadBatchesWithOptionalDepartments } from '@/lib/batches-loader'
import { AsyncState } from '@/components/ui/AsyncState'
import { CeilingNotice } from '@/components/ui/CeilingNotice'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { getCeilingTier } from '@/lib/rights'

export function BatchesPage() {
  const { hasRight, user, subjects } = useAuth()
  const effectiveRights = user?.rights ?? []
  const ceilingTier = getCeilingTier(effectiveRights, { subjects })
  const canCreate = hasRight(RIGHTS.BATCHES_CREATE)
  const canEdit = hasRight(RIGHTS.BATCHES_EDIT)
  const canDeactivate = hasRight(RIGHTS.BATCHES_DEACTIVATE)
  const canEnrollStudents =
    hasRight(RIGHTS.BATCHES_ENROLL_STUDENTS) || hasRight(RIGHTS.BATCHES_EDIT)
  const canRemoveStudents =
    hasRight(RIGHTS.BATCHES_REMOVE_STUDENTS) || hasRight(RIGHTS.BATCHES_EDIT)

  const [batches, setBatches] = useState<Batch[]>([])
  const [departments, setDepartments] = useState<Department[]>([])

  const [isLoading, setIsLoading] = useState(true)
  const [pageError, setPageError] = useState<string | null>(null)
  const [apiState, setApiState] = useState<ApiStateKind>('loading')

  const [searchQuery, setSearchQuery] = useState('')
  const [departmentFilter, setDepartmentFilter] = useState('all')
  const [showInactive, setShowInactive] = useState(false)

  const [isFormOpen, setIsFormOpen] = useState(false)
  const [editingBatch, setEditingBatch] = useState<Batch | null>(null)

  const [name, setName] = useState('')
  const [departmentId, setDepartmentId] = useState('')
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isUpdatingStatusId, setIsUpdatingStatusId] = useState<string | null>(
    null,
  )
  const [pendingDeactivate, setPendingDeactivate] = useState<Batch | null>(null)

  // Batch members modal state
  const [selectedBatch, setSelectedBatch] = useState<Batch | null>(null)
  const [members, setMembers] = useState<BatchMember[]>([])
  const [isLoadingMembers, setIsLoadingMembers] = useState(false)
  const [membersError, setMembersError] = useState<string | null>(null)
  const [studentIdsInput, setStudentIdsInput] = useState('')
  const [isEnrolling, setIsEnrolling] = useState(false)
  const [removingUserId, setRemovingUserId] = useState<string | null>(null)

  const loadData = useCallback(async () => {
    setIsLoading(true)
    setPageError(null)

    try {
      const { batches: loadedBatches, departments: loadedDepartments } =
        await loadBatchesWithOptionalDepartments({
          getBatches: () =>
            batchService.getBatches({
              ...(departmentFilter !== 'all'
                ? { department_id: departmentFilter }
                : {}),
            }),
          getDepartments: () => departmentService.getDepartments(),
        })

      setBatches(loadedBatches)
      setDepartments(loadedDepartments)
      setApiState('empty')
    } catch (error) {
      const state = getApiState(error)
      setApiState(state)
      if (state !== 'forbidden') setPageError(getErrorMessage(error, 'Failed to load batches.'))
    } finally {
      setIsLoading(false)
    }
  }, [departmentFilter])

  useEffect(() => {
    void loadData()
  }, [loadData])

  const loadBatchMembers = useCallback(async (batchId: string) => {
    setIsLoadingMembers(true)
    setMembersError(null)

    try {
      const list = await batchMembersService.listAllBatchMembers(batchId)
      setMembers(list)
    } catch (error) {
      setMembersError(getErrorMessage(error, 'Failed to load batch members.'))
    } finally {
      setIsLoadingMembers(false)
    }
  }, [])

  function openMembersPanel(batch: Batch) {
    setSelectedBatch(batch)
    setStudentIdsInput('')
    setMembersError(null)
    void loadBatchMembers(batch.id)
  }

  function closeMembersPanel() {
    setSelectedBatch(null)
    setMembers([])
    setStudentIdsInput('')
    setMembersError(null)
  }

  async function handleEnrollStudents(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!selectedBatch || !canEnrollStudents) return

    const userIds = studentIdsInput
      .split(/[\s,]+/)
      .map((id) => id.trim())
      .filter(Boolean)

    if (userIds.length === 0) {
      setMembersError('Enter at least one student user ID.')
      return
    }

    setIsEnrolling(true)
    setMembersError(null)

    try {
      await batchMembersService.enrollStudents(selectedBatch.id, {
        user_ids: userIds,
      })
      setStudentIdsInput('')
      await loadBatchMembers(selectedBatch.id)
    } catch (error) {
      setMembersError(getErrorMessage(error, 'Failed to enroll students.'))
    } finally {
      setIsEnrolling(false)
    }
  }

  async function handleRemoveMember(userId: string) {
    if (!selectedBatch || !canRemoveStudents) return

    setRemovingUserId(userId)
    setMembersError(null)

    try {
      await batchMembersService.removeStudent(selectedBatch.id, userId)
      setMembers((prev) => prev.filter((member) => member.user_id !== userId))
    } catch (error) {
      setMembersError(getErrorMessage(error, 'Failed to remove student.'))
    } finally {
      setRemovingUserId(null)
    }
  }

  const filteredBatches = useMemo(() => {
    const query = searchQuery.trim().toLowerCase()

    return batches.filter((batch) => {
      const matchesSearch = batch.name.toLowerCase().includes(query)
      const matchesStatus = showInactive || batch.is_active

      return matchesSearch && matchesStatus
    })
  }, [batches, searchQuery, showInactive])

  function getDepartmentName(id: string | null) {
    if (!id) return 'Unassigned'

    return (
      departments.find((department) => department.id === id)?.name ||
      'Department unavailable'
    )
  }

  function openCreateForm() {
    if (!canCreate) return

    setEditingBatch(null)
    setName('')
    setDepartmentId('')
    setFieldErrors({})
    setFormError(null)
    setIsFormOpen(true)
  }

  function openEditForm(batch: Batch) {
    if (!canEdit) return

    setEditingBatch(batch)
    setName(batch.name)
    setDepartmentId(batch.department_id || '')
    setFieldErrors({})
    setFormError(null)
    setIsFormOpen(true)
  }

  function closeForm() {
    if (isSubmitting) return

    setIsFormOpen(false)
    setEditingBatch(null)
    setName('')
    setDepartmentId('')
    setFieldErrors({})
    setFormError(null)
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()

    const trimmedName = name.trim()

    setFieldErrors({})
    setFormError(null)

    if (!trimmedName) {
      setFieldErrors({ name: 'Batch name is required.' })
      return
    }

    if (editingBatch ? !canEdit : !canCreate) {
      setFormError('You do not have the right to save this batch.')
      return
    }

    setIsSubmitting(true)

    try {
      const payload = {
        name: trimmedName,
        department_id: departmentId || null,
      }

      const savedBatch = editingBatch
        ? await batchService.updateBatch(editingBatch.id, payload)
        : await batchService.createBatch(payload)

      setBatches((previous) => {
        const exists = previous.some((batch) => batch.id === savedBatch.id)

        if (exists) {
          return previous.map((batch) =>
            batch.id === savedBatch.id ? savedBatch : batch,
          )
        }

        return [savedBatch, ...previous]
      })

      setIsFormOpen(false)
      setEditingBatch(null)
      setName('')
      setDepartmentId('')
      setFieldErrors({})
      setFormError(null)

      await loadData()
    } catch (error) {
      setFormError(getErrorMessage(error, 'Failed to save batch.'))

      const errors = getFieldErrors(error)

      if (Object.keys(errors).length > 0) {
        setFieldErrors(errors)
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  async function handleToggleStatus(batch: Batch) {
    if (!canDeactivate) return

    setPageError(null)
    setIsUpdatingStatusId(batch.id)

    try {
      const updatedBatch = batch.is_active
        ? await batchService.deactivateBatch(batch.id)
        : await batchService.activateBatch(batch.id)

      setBatches((previous) =>
        previous.map((item) =>
          item.id === updatedBatch.id ? updatedBatch : item,
        ),
      )
    } catch (error) {
      setPageError(
        getErrorMessage(
          error,
          `Failed to ${batch.is_active ? 'deactivate' : 'activate'} batch.`,
        ),
      )
    } finally {
      setIsUpdatingStatusId(null)
    }
  }

  return (
    <AppLayout>
      <div className="mx-auto max-w-6xl space-y-6">
        {apiState === 'forbidden' ? <AsyncState state="forbidden" /> : <>
        {ceilingTier !== 'full' && (
          <CeilingNotice
            rights={effectiveRights}
            subjects={subjects}
            screenTitle="Batches"
            showModuleBreakdown={ceilingTier === 'limited'}
          />
        )}
        {/* Page Header */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <h1 className="text-2xl font-bold tracking-tight text-foreground-strong">
              Batches
            </h1>

            <p className="text-xs text-muted">
              Create and manage academic batches and their department assignments.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => void loadData()}
              disabled={isLoading}
              title="Refresh batches"
              className="h-9 w-9 p-0"
            >
              <RefreshCw
                size={14}
                className={isLoading ? 'animate-spin' : ''}
              />
            </Button>

            {canCreate && (
              <Button
                variant="primary"
                size="md"
                onClick={openCreateForm}
              >
                <Plus size={15} className="mr-1.5" />
                Add Batch
              </Button>
            )}
          </div>
        </div>

        {pageError && (
          <Alert variant="error" title="Batch Error">
            <div className="flex items-center justify-between gap-4">
              <span>{pageError}</span>

              <Button
                variant="outline"
                size="sm"
                onClick={() => void loadData()}
              >
                Retry
              </Button>
            </div>
          </Alert>
        )}

        {isFormOpen && (
          <form
            onSubmit={(event) => void handleSubmit(event)}
            className="space-y-4 rounded-card border border-border/80 bg-surface-elevated p-5 shadow-xs"
          >
            <div>
              <h2 className="text-sm font-semibold text-foreground-strong">
                {editingBatch ? 'Edit Batch' : 'Create Batch'}
              </h2>

              <p className="mt-1 text-xs text-muted">
                Enter the batch name and optionally assign a department.
              </p>
            </div>

            {formError && (
              <Alert variant="error" title="Unable to Save Batch">
                {formError}
              </Alert>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label
                  htmlFor="batch-name"
                  className="text-xs font-semibold text-foreground"
                >
                  Batch Name
                </label>

                <Input
                  id="batch-name"
                  type="text"
                  placeholder="Enter batch name"
                  value={name}
                  onChange={(event) => {
                    setName(event.target.value)
                    setFieldErrors((previous) => ({
                      ...previous,
                      name: '',
                    }))
                  }}
                  maxLength={100}
                  className="h-10 text-sm"
                  disabled={isSubmitting}
                />

                {fieldErrors.name && (
                  <p className="text-xs font-medium text-danger">
                    {fieldErrors.name}
                  </p>
                )}
              </div>

              {departments.length > 0 && (
                <div className="space-y-1.5">
                  <label
                    htmlFor="batch-department"
                    className="text-xs font-semibold text-foreground"
                  >
                    Department
                  </label>

                  <select
                    id="batch-department"
                    value={departmentId}
                    onChange={(event) => setDepartmentId(event.target.value)}
                    disabled={isSubmitting}
                    className="h-10 w-full rounded-control border border-border bg-surface px-3 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/15 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <option value="">No department</option>

                    {departments
                      .filter((department) => department.is_active)
                      .map((department) => (
                        <option key={department.id} value={department.id}>
                          {department.name}
                        </option>
                      ))}
                  </select>

                  {fieldErrors.department_id && (
                    <p className="text-xs font-medium text-danger">
                      {fieldErrors.department_id}
                    </p>
                  )}
                </div>
              )}
            </div>

            <div className="flex items-center gap-2">
              <Button
                type="submit"
                variant="primary"
                size="md"
                disabled={isSubmitting}
              >
                {isSubmitting
                  ? 'Saving...'
                  : editingBatch
                    ? 'Save Changes'
                    : 'Create Batch'}
              </Button>

              <Button
                type="button"
                variant="outline"
                size="md"
                onClick={closeForm}
                disabled={isSubmitting}
              >
                Cancel
              </Button>
            </div>
          </form>
        )}

        {selectedBatch && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <div className="w-full max-w-2xl space-y-4 rounded-card border border-border bg-surface-elevated p-6 shadow-lg">
              <div className="flex items-center justify-between gap-4 border-b border-border/70 pb-3">
                <div>
                  <h2 className="text-base font-semibold text-foreground-strong">
                    Batch Members — {selectedBatch.name}
                  </h2>
                  <p className="mt-0.5 text-xs text-muted">
                    View enrolled students, add student user IDs, or remove members.
                  </p>
                </div>

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={closeMembersPanel}
                >
                  <X size={14} className="mr-1" />
                  Close
                </Button>
              </div>

              {membersError && (
                <Alert variant="error" title="Members Error">
                  {membersError}
                </Alert>
              )}

              {canEnrollStudents && (
                <form
                  onSubmit={(event) => void handleEnrollStudents(event)}
                  className="flex flex-col gap-2 sm:flex-row sm:items-center"
                >
                  <Input
                    type="text"
                    placeholder="Enter student user IDs (comma or space separated)"
                    value={studentIdsInput}
                    onChange={(event) => setStudentIdsInput(event.target.value)}
                    disabled={isEnrolling}
                    className="h-9 flex-1 text-xs"
                  />
                  <Button
                    type="submit"
                    variant="primary"
                    size="sm"
                    disabled={isEnrolling}
                  >
                    {isEnrolling ? 'Enrolling...' : 'Enroll Students'}
                  </Button>
                </form>
              )}

              <div className="max-h-72 overflow-y-auto">
                {isLoadingMembers ? (
                  <div className="flex items-center justify-center py-8 text-xs text-muted">
                    <Spinner size="sm" className="mr-2 text-primary" />
                    Loading members...
                  </div>
                ) : members.length === 0 ? (
                  <p className="py-6 text-center text-xs text-muted">
                    No students enrolled in this batch yet.
                  </p>
                ) : (
                  <div className="divide-y divide-border/70 rounded-control border border-border/70">
                    {members.map((member) => (
                      <div
                        key={member.id}
                        className="flex items-center justify-between gap-3 px-4 py-2.5 text-xs"
                      >
                        <div>
                          <span className="font-semibold text-foreground">
                            {member.user_id}
                          </span>
                          <span className="ml-3 text-muted">
                            Enrolled:{' '}
                            {new Date(member.enrolled_at).toLocaleDateString()}
                          </span>
                        </div>

                        {canRemoveStudents && (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() =>
                              void handleRemoveMember(member.user_id)
                            }
                            disabled={removingUserId === member.user_id}
                          >
                            <Trash2 size={13} className="mr-1" />
                            {removingUserId === member.user_id
                              ? 'Removing...'
                              : 'Remove'}
                          </Button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:w-72">
            <Search
              size={15}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
            />

            <Input
              type="text"
              placeholder="Search batches..."
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              className="h-9 pl-9 text-xs"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {departments.length > 0 && (
              <select
                value={departmentFilter}
                onChange={(event) => setDepartmentFilter(event.target.value)}
                className="h-9 rounded-control border border-border bg-surface px-3 text-xs text-foreground outline-none focus:border-primary"
              >
                <option value="all">All Departments</option>

                {departments.map((department) => (
                  <option key={department.id} value={department.id}>
                    {department.name}
                  </option>
                ))}
              </select>
            )}

            <label className="flex items-center gap-2 text-xs font-medium text-muted">
              <input
                type="checkbox"
                checked={showInactive}
                onChange={(event) => setShowInactive(event.target.checked)}
                className="h-4 w-4 accent-primary"
              />
              Show inactive
            </label>
          </div>
        </div>

        {isLoading ? (
          <div className="flex items-center justify-center rounded-card border border-border/80 bg-surface-elevated py-16 shadow-xs">
            <Spinner size="md" className="mr-2.5 text-primary" />
            <span className="text-xs font-medium text-muted">
              Loading batches...
            </span>
          </div>
        ) : (
          <div className="overflow-hidden rounded-card border border-border/80 bg-surface-elevated shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead className="border-b border-border bg-surface/70">
                  <tr>
                    <th className="px-5 py-3 text-xs font-semibold text-muted">
                      Batch Name
                    </th>
                    <th className="px-5 py-3 text-xs font-semibold text-muted">
                      Department
                    </th>
                    <th className="px-5 py-3 text-xs font-semibold text-muted">
                      Status
                    </th>
                    <th className="px-5 py-3 text-right text-xs font-semibold text-muted">
                      Actions
                    </th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-border/70">
                  {filteredBatches.map((batch) => (
                    <tr
                      key={batch.id}
                      className="transition-colors hover:bg-surface/50"
                    >
                      <td className="px-5 py-4">
                        <span className="text-sm font-semibold text-foreground">
                          {batch.name}
                        </span>
                      </td>

                      <td className="px-5 py-4">
                        <span className="text-xs text-muted">
                          {getDepartmentName(batch.department_id)}
                        </span>
                      </td>

                      <td className="px-5 py-4">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-1 text-[10px] font-bold ${
                            batch.is_active
                              ? 'bg-success/10 text-success'
                              : 'bg-border/70 text-muted'
                          }`}
                        >
                          {batch.is_active ? 'Active' : 'Inactive'}
                        </span>
                      </td>

                      <td className="px-5 py-4">
                        <div className="flex flex-wrap justify-end gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => openMembersPanel(batch)}
                            disabled={isUpdatingStatusId === batch.id}
                          >
                            <Users size={13} className="mr-1.5" />
                            Members
                          </Button>

                          {canEdit && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => openEditForm(batch)}
                              disabled={isUpdatingStatusId === batch.id}
                            >
                              <Pencil size={13} className="mr-1.5" />
                              Edit
                            </Button>
                          )}

                          {canDeactivate && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() =>
                                batch.is_active
                                  ? setPendingDeactivate(batch)
                                  : void handleToggleStatus(batch)
                              }
                              disabled={isUpdatingStatusId === batch.id}
                            >
                              {isUpdatingStatusId === batch.id
                                ? 'Updating...'
                                : batch.is_active
                                  ? 'Deactivate'
                                  : 'Activate'}
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}

                  {filteredBatches.length === 0 && (
                    <tr>
                      <td
                        colSpan={4}
                        className="px-5 py-12 text-center text-xs text-muted"
                      >
                        {searchQuery ||
                        departmentFilter !== 'all' ||
                        showInactive
                          ? 'No batches match the selected filters.'
                          : 'No batches found. Create your first batch.'}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className="border-t border-border/70 px-5 py-3">
              <p className="text-[11px] text-muted">
                Showing {filteredBatches.length} of {batches.length} batches
              </p>
            </div>
          </div>
        )}
        </>}
      </div>

      <ConfirmDialog
        open={Boolean(pendingDeactivate)}
        onClose={() => setPendingDeactivate(null)}
        onConfirm={() => {
          if (pendingDeactivate) {
            void handleToggleStatus(pendingDeactivate)
            setPendingDeactivate(null)
          }
        }}
        title="Deactivate batch?"
        message={
          pendingDeactivate
            ? `Deactivating "${pendingDeactivate.name}" removes it from active batch selections and new role scopes until reactivated.`
            : ''
        }
        confirmText="Deactivate"
        confirmVariant="danger"
      />
    </AppLayout>
  )
}