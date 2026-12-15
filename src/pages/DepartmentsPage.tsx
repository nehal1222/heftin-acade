
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Plus, Search, RefreshCw, Pencil, Power, Trash2 } from 'lucide-react'

import { AppLayout } from '@/layouts/AppLayout'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Alert } from '@/components/ui/Alert'
import { Spinner } from '@/components/ui/Spinner'
import { useAuth } from '@/contexts/useAuth'
import { RIGHTS } from '@/lib/rights'
import { academyWorkspaceService } from '@/services/academy-workspace.service'
import { departmentService } from '@/services/department.service'
import type { Department } from '@/services/department.service'
import { getErrorMessage, getFieldErrors } from '@/lib/axios'
import { getApiState, type ApiStateKind } from '@/lib/api-state'
import { AsyncState } from '@/components/ui/AsyncState'
import { CeilingNotice } from '@/components/ui/CeilingNotice'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { getCeilingTier } from '@/lib/rights'

export function DepartmentsPage() {
  const { hasRight, user, access, subjects } = useAuth()
  const effectiveRights = user?.rights ?? []
  const ceilingTier = getCeilingTier(effectiveRights, { subjects })
  const canCreate = hasRight(RIGHTS.DEPARTMENTS_CREATE)
  const canEdit = hasRight(RIGHTS.DEPARTMENTS_EDIT)
  const canDeactivate = hasRight(RIGHTS.DEPARTMENTS_DEACTIVATE)
  const canDelete =
    hasRight(RIGHTS.DEPARTMENTS_DELETE) || access.org_admin || access.heftin_admin

  const [departments, setDepartments] = useState<Department[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [pageError, setPageError] = useState<string | null>(null)
  const [pageNotice, setPageNotice] = useState<string | null>(null)
  const [apiState, setApiState] = useState<ApiStateKind>('loading')

  const [searchQuery, setSearchQuery] = useState('')
  const [showInactive, setShowInactive] = useState(false)

  const [isFormOpen, setIsFormOpen] = useState(false)
  const [editingDepartment, setEditingDepartment] =
    useState<Department | null>(null)

  const [name, setName] = useState('')
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [updatingId, setUpdatingId] = useState<string | null>(null)
  const [pendingDeactivate, setPendingDeactivate] = useState<Department | null>(null)
  const [pendingDelete, setPendingDelete] = useState<Department | null>(null)
  const [deleting, setDeleting] = useState(false)

  const loadDepartments = useCallback(async () => {
    setIsLoading(true)
    setPageError(null)

    try {
      const result = await departmentService.getDepartments()
      setDepartments(result)
      setApiState('empty')
    } catch (error) {
      const state = getApiState(error)
      setApiState(state)
      if (state !== 'forbidden') setPageError(getErrorMessage(error, 'Failed to load departments.'))
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadDepartments()
  }, [loadDepartments])

  const filteredDepartments = useMemo(() => {
    const query = searchQuery.trim().toLowerCase()

    return departments.filter((department) => {
      const matchesSearch = department.name.toLowerCase().includes(query)
      const matchesStatus = showInactive || department.is_active

      return matchesSearch && matchesStatus
    })
  }, [departments, searchQuery, showInactive])

  function openCreateForm() {
    if (!canCreate) return

    setEditingDepartment(null)
    setName('')
    setFieldErrors({})
    setFormError(null)
    setIsFormOpen(true)
  }

  function openEditForm(department: Department) {
    if (!canEdit) return

    setEditingDepartment(department)
    setName(department.name)
    setFieldErrors({})
    setFormError(null)
    setIsFormOpen(true)
  }

  function closeForm() {
    if (isSubmitting) return

    setIsFormOpen(false)
    setEditingDepartment(null)
    setName('')
    setFieldErrors({})
    setFormError(null)
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()

    const trimmedName = name.trim()

    setFieldErrors({})
    setFormError(null)

    if (!trimmedName) {
      setFieldErrors({ name: 'Department name is required.' })
      return
    }

    if (editingDepartment ? !canEdit : !canCreate) {
      setFormError('You do not have the right to save this department.')
      return
    }

    setIsSubmitting(true)

    try {
      let savedDepartment: Department

      if (editingDepartment) {
        savedDepartment = await departmentService.updateDepartment(
          editingDepartment.id,
          { name: trimmedName },
        )
      } else {
        savedDepartment = await departmentService.createDepartment({
          name: trimmedName,
        })
      }

      setDepartments((previous) => {
        const exists = previous.some(
          (department) => department.id === savedDepartment.id,
        )

        if (exists) {
          return previous.map((department) =>
            department.id === savedDepartment.id
              ? savedDepartment
              : department,
          )
        }

        return [savedDepartment, ...previous]
      })

      closeFormAfterSave()
    } catch (error) {
      setFormError(
        getErrorMessage(error, 'Failed to save department.'),
      )

      const errors = getFieldErrors(error)

      if (Object.keys(errors).length > 0) {
        setFieldErrors(errors)
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  function closeFormAfterSave() {
    setIsFormOpen(false)
    setEditingDepartment(null)
    setName('')
    setFieldErrors({})
    setFormError(null)
  }

  async function handleToggleStatus(department: Department) {
    if (!canDeactivate) return

    setUpdatingId(department.id)
    setPageError(null)

    try {
      const updatedDepartment = department.is_active
        ? await departmentService.deactivateDepartment(department.id)
        : await departmentService.activateDepartment(department.id)

      setDepartments((previous) =>
        previous.map((item) =>
          item.id === updatedDepartment.id ? updatedDepartment : item,
        ),
      )
    } catch (error) {
      setPageError(
        getErrorMessage(error, 'Failed to update department status.'),
      )
    } finally {
      setUpdatingId(null)
    }
  }

  async function handleConfirmDelete() {
    if (!pendingDelete || !canDelete) return
    setDeleting(true)
    setPageError(null)
    try {
      await departmentService.deleteDepartment(pendingDelete.id)
      setDepartments((previous) =>
        previous.filter((item) => item.id !== pendingDelete.id),
      )
      academyWorkspaceService.logActivity({
        actor: user?.full_name || 'Admin',
        actorId: user?.id,
        actorEmail: user?.email,
        orgId: user?.organization?.id,
        role: access.heftin_admin ? 'Super Admin' : 'Organization Admin',
        action: 'Deleted department',
        target: pendingDelete.name,
        category: 'organization',
      })
      setPageNotice(`Department "${pendingDelete.name}" deleted.`)
      setPendingDelete(null)
    } catch (error) {
      setPageError(getErrorMessage(error, 'Failed to delete department.'))
      setPendingDelete(null)
    } finally {
      setDeleting(false)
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
            screenTitle="Departments"
            showModuleBreakdown={ceilingTier === 'limited'}
          />
        )}
        {/* Page Header */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <h1 className="text-2xl font-bold tracking-tight text-foreground-strong">
              Departments
            </h1>

            <p className="text-xs text-muted">
              Create and manage departments across your organization.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => void loadDepartments()}
              disabled={isLoading}
              title="Refresh departments"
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
                Add Department
              </Button>
            )}
          </div>
        </div>

        {pageNotice && (
          <Alert variant="success" onDismiss={() => setPageNotice(null)}>
            {pageNotice}
          </Alert>
        )}

        {/* Page Error */}
        {pageError && (
          <Alert variant="error" title="Department Error">
            <div className="flex items-center justify-between gap-4">
              <span>{pageError}</span>

              <Button
                variant="outline"
                size="sm"
                onClick={() => void loadDepartments()}
              >
                Retry
              </Button>
            </div>
          </Alert>
        )}

        {/* Create / Edit Form */}
        {isFormOpen && (
          <form
            onSubmit={(event) => void handleSubmit(event)}
            className="space-y-4 rounded-card border border-border/80 bg-surface-elevated p-5 shadow-xs"
          >
            <div>
              <h2 className="text-sm font-semibold text-foreground-strong">
                {editingDepartment ? 'Edit Department' : 'Create Department'}
              </h2>

              <p className="mt-1 text-xs text-muted">
                Enter a unique department name.
              </p>
            </div>

            {formError && (
              <Alert variant="error" title="Unable to Save Department">
                {formError}
              </Alert>
            )}

            <div className="max-w-xl space-y-1.5">
              <label
                htmlFor="department-name"
                className="text-xs font-semibold text-foreground"
              >
                Department Name
              </label>

              <Input
                id="department-name"
                type="text"
                placeholder="Enter department name"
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

            <div className="flex items-center gap-2">
              <Button
                type="submit"
                variant="primary"
                size="md"
                disabled={isSubmitting}
              >
                {isSubmitting
                  ? 'Saving...'
                  : editingDepartment
                    ? 'Save Changes'
                    : 'Create Department'}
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

        {/* Search and Filters */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:w-72">
            <Search
              size={15}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
            />

            <Input
              type="text"
              placeholder="Search departments..."
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              className="h-9 pl-9 text-xs"
            />
          </div>

          <label className="flex items-center gap-2 text-xs font-medium text-muted">
            <input
              type="checkbox"
              checked={showInactive}
              onChange={(event) => setShowInactive(event.target.checked)}
              className="h-4 w-4 accent-primary"
            />
            Show inactive departments
          </label>
        </div>

        {/* Departments Table */}
        {isLoading ? (
          <div className="flex items-center justify-center rounded-card border border-border/80 bg-surface-elevated py-16 shadow-xs">
            <Spinner size="md" className="mr-2.5 text-primary" />
            <span className="text-xs font-medium text-muted">
              Loading departments...
            </span>
          </div>
        ) : (
          <div className="overflow-hidden rounded-card border border-border/80 bg-surface-elevated shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead className="border-b border-border bg-surface/70">
                  <tr>
                    <th className="px-5 py-3 text-xs font-semibold text-muted">
                      Department Name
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
                  {filteredDepartments.map((department) => (
                    <tr
                      key={department.id}
                      className="transition-colors hover:bg-surface/50"
                    >
                      <td className="px-5 py-4">
                        <span className="text-sm font-semibold text-foreground">
                          {department.name}
                        </span>
                      </td>

                      <td className="px-5 py-4">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-1 text-[10px] font-bold ${
                            department.is_active
                              ? 'bg-success/10 text-success'
                              : 'bg-border/70 text-muted'
                          }`}
                        >
                          {department.is_active ? 'Active' : 'Inactive'}
                        </span>
                      </td>

                      <td className="px-5 py-4">
                        <div className="flex justify-end gap-2">
                          {canEdit && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => openEditForm(department)}
                              disabled={updatingId === department.id}
                              title="Edit department"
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
                                department.is_active
                                  ? setPendingDeactivate(department)
                                  : void handleToggleStatus(department)
                              }
                              disabled={updatingId === department.id}
                              title={
                                department.is_active
                                  ? 'Deactivate department'
                                  : 'Activate department'
                              }
                            >
                              <Power size={13} className="mr-1.5" />
                              {updatingId === department.id
                                ? 'Updating...'
                                : department.is_active
                                  ? 'Deactivate'
                                  : 'Activate'}
                            </Button>
                          )}

                          {canDelete && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setPendingDelete(department)}
                              title="Delete department"
                              aria-label={`Delete ${department.name}`}
                              className="text-danger hover:bg-danger/10 hover:text-danger"
                            >
                              <Trash2 size={14} />
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}

                  {filteredDepartments.length === 0 && (
                    <tr>
                      <td
                        colSpan={3}
                        className="px-5 py-12 text-center text-xs text-muted"
                      >
                        {searchQuery
                          ? 'No departments match your search.'
                          : 'No departments found. Create your first department.'}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className="border-t border-border/70 px-5 py-3">
              <p className="text-[11px] text-muted">
                Showing {filteredDepartments.length} of {departments.length}{' '}
                departments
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
        title="Deactivate department?"
        message={
          pendingDeactivate
            ? `Deactivating "${pendingDeactivate.name}" hides it from active department selections and new role scopes until reactivated.`
            : ''
        }
        confirmText="Deactivate"
        confirmVariant="danger"
      />

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        onClose={() => !deleting && setPendingDelete(null)}
        onConfirm={() => void handleConfirmDelete()}
        title="Delete department?"
        message={
          pendingDelete
            ? `Permanently remove "${pendingDelete.name}"? Any batches assigned to it will become unassigned.`
            : ''
        }
        confirmText="Delete department"
        confirmVariant="danger"
        loading={deleting}
      />
    </AppLayout>
  )
}