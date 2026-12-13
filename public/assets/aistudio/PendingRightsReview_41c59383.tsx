
import { useEffect, useMemo, useState } from 'react'
import {
  CheckCircle2,
  Clock,
  ShieldCheck,
  AlertTriangle,
} from 'lucide-react'

import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { Checkbox } from '@/components/ui/Checkbox'
import { Dialog } from '@/components/ui/Dialog'

import { useAuth } from '@/contexts/useAuth'
import { getErrorMessage } from '@/lib/axios'
import { customModuleService } from '@/services/custom-module.service'

import type { CustomModule } from '@/types/custom-modules'
import type { RightOut } from '@/types/catalog'

type PendingRightsReviewProps = {
  open: boolean
  customModule: CustomModule | null
  onClose: () => void
  onReviewed: (module: CustomModule) => void
}

export function PendingRightsReview({
  open,
  customModule,
  onClose,
  onReviewed,
}: PendingRightsReviewProps) {
  const { rightsSet, access } = useAuth()

  const isOrgAdmin = access.org_admin

  const canApproveAdditions =
    isOrgAdmin || rightsSet.has('custom_modules.approve_additions')

  const [pendingRights, setPendingRights] = useState<RightOut[]>([])
  const [selectedRights, setSelectedRights] = useState<string[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [acknowledged, setAcknowledged] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const availableRights = useMemo(
    () =>
      pendingRights.filter(
        (right) =>
          right.is_active &&
          !right.is_platform &&
          (isOrgAdmin || rightsSet.has(right.code)),
      ),
    [pendingRights, isOrgAdmin, rightsSet],
  )

  const restrictedRights = useMemo(
    () =>
      pendingRights.filter(
        (right) =>
          !right.is_active ||
          right.is_platform ||
          (!isOrgAdmin && !rightsSet.has(right.code)),
      ),
    [pendingRights, isOrgAdmin, rightsSet],
  )

  const hasRestrictedRights = restrictedRights.length > 0

  const canSubmit =
    pendingRights.length > 0 &&
    acknowledged &&
    canApproveAdditions &&
    !isLoading &&
    !isSubmitting

  useEffect(() => {
    if (!open || !customModule) return

    let cancelled = false

    async function loadPendingRights() {
      setIsLoading(true)
      setError(null)
      setSelectedRights([])
      setPendingRights([])
      setAcknowledged(false)

      try {
        const result = await customModuleService.getPendingRights(
          customModule!.id,
        )

        if (!cancelled) {
          setPendingRights(result.items)
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            getErrorMessage(err, 'Failed to load pending rights.'),
          )
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false)
        }
      }
    }

    void loadPendingRights()

    return () => {
      cancelled = true
    }
  }, [open, customModule])

  function handleToggle(code: string) {
    if (!availableRights.some((right) => right.code === code)) {
      return
    }

    setSelectedRights((previous) =>
      previous.includes(code)
        ? previous.filter((item) => item !== code)
        : [...previous, code],
    )
  }

  function handleSelectAll() {
    const allCodes = availableRights.map((right) => right.code)

    setSelectedRights((previous) =>
      allCodes.every((code) => previous.includes(code))
        ? previous.filter((code) => !allCodes.includes(code))
        : Array.from(new Set([...previous, ...allCodes])),
    )
  }

  async function handleApprove() {
    if (!customModule || !canSubmit) return

    setError(null)
    setIsSubmitting(true)

    try {
      const updated = await customModuleService.review(customModule.id, {
        add: selectedRights,
      })

      onReviewed(updated)
      onClose()
    } catch (err) {
      setError(
        getErrorMessage(err, 'Failed to approve pending rights.'),
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  const allSelected =
    availableRights.length > 0 &&
    availableRights.every((right) =>
      selectedRights.includes(right.code),
    )

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Pending Rights Review"
      className="max-h-[90vh] max-w-xl overflow-y-auto"
    >
      <div className="space-y-5">
        {error && (
          <Alert variant="error" title="Review Failed">
            {error}
          </Alert>
        )}

        {customModule && (
          <div className="rounded-card border border-border/70 bg-surface p-4">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-control bg-primary-soft text-primary">
                <ShieldCheck size={20} />
              </div>

              <div className="min-w-0">
                <h3 className="text-sm font-semibold text-foreground-strong">
                  {customModule.display_name || customModule.name}
                </h3>

                <p className="mt-1 text-xs text-muted">
                  Parent module: {customModule.module}
                </p>

                <p className="mt-1 text-xs text-muted">
                  Audience: {customModule.audience}
                </p>
              </div>
            </div>
          </div>
        )}

        <div>
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-foreground-strong">
                Newly Added Rights
              </h3>

              <p className="mt-1 text-xs text-muted">
                These rights were added to the parent module after this
                custom module was created.
              </p>
            </div>

            <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800">
              <Clock size={12} />
              {pendingRights.length} pending
            </span>
          </div>

          {isLoading ? (
            <div className="py-10 text-center text-xs text-muted">
              Loading pending rights...
            </div>
          ) : pendingRights.length === 0 ? (
            <div className="mt-4 rounded-card border border-border/70 bg-surface p-8 text-center">
              <CheckCircle2
                size={28}
                className="mx-auto text-emerald-600"
              />

              <p className="mt-3 text-sm font-semibold text-foreground">
                No pending additions
              </p>

              <p className="mt-1 text-xs text-muted">
                This custom module is up to date with its parent module.
              </p>
            </div>
          ) : (
            <>
              {hasRestrictedRights && (
                <Alert variant="warning" className="mt-4">
                  <div className="flex items-start gap-2">
                    <AlertTriangle size={16} className="mt-0.5 shrink-0" />

                    <div>
                      <p className="font-semibold">
                        {restrictedRights.length} restricted right(s)
                      </p>

                      <p className="mt-1">
                        These rights are inactive, platform-only, or outside
                        your rights ceiling. They cannot be selected. If you
                        submit this review, they will not be added, but they
                        will still be marked as reviewed by the backend.
                      </p>
                    </div>
                  </div>
                </Alert>
              )}

              {!canApproveAdditions && (
                <Alert variant="warning" className="mt-4">
                  You do not have the right to review pending rights.
                  You need the custom_modules.approve_additions right.
                </Alert>
              )}

              <div className="mt-4 rounded-card border border-border/70 bg-surface-elevated p-3">
                <div className="flex items-center justify-between border-b border-border/60 pb-3">
                  <span className="text-xs font-semibold text-foreground">
                    {selectedRights.length} of {availableRights.length} selectable
                    rights selected
                  </span>

                  {availableRights.length > 0 && (
                    <button
                      type="button"
                      onClick={handleSelectAll}
                      className="text-xs font-semibold text-primary hover:underline"
                      disabled={isSubmitting}
                    >
                      {allSelected ? 'Deselect all' : 'Select all'}
                    </button>
                  )}
                </div>

                <div className="mt-3 space-y-2">
                  {pendingRights.map((right) => {
                    const canSelect = availableRights.some(
                      (item) => item.code === right.code,
                    )

                    const isSelected = selectedRights.includes(right.code)

                    return (
                      <label
                        key={right.code}
                        className={`flex items-start gap-3 rounded-control border p-3 transition-colors ${
                          !canSelect
                            ? 'cursor-not-allowed border-border/50 bg-surface opacity-70'
                            : isSelected
                              ? 'cursor-pointer border-primary-tint-4/80 bg-primary-soft/30'
                              : 'cursor-pointer border-border/60 bg-surface hover:border-primary-tint-4/50'
                        }`}
                      >
                        <Checkbox
                          checked={isSelected}
                          onChange={() => handleToggle(right.code)}
                          disabled={!canSelect || isSubmitting}
                          className="mt-0.5"
                        />

                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-semibold text-foreground-strong">
                            {right.display_name}
                          </p>

                          <p className="mt-1 break-all text-[11px] text-muted">
                            {right.code}
                          </p>

                          {right.description && (
                            <p className="mt-1 text-xs text-muted">
                              {right.description}
                            </p>
                          )}

                          {!canSelect && (
                            <p className="mt-1 text-xs font-medium text-amber-700">
                              Outside your rights ceiling or unavailable
                            </p>
                          )}
                        </div>

                        <span className="shrink-0 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                          New
                        </span>
                      </label>
                    )
                  })}
                </div>
              </div>

              <div className="mt-4 rounded-card border border-amber-200 bg-amber-50 p-3">
                <p className="text-xs font-semibold text-amber-900">
                  Important: Review behavior
                </p>

                <p className="mt-1 text-xs text-amber-800">
                  The backend adds the selected rights to this custom module.
                  Every other pending right not included in this submission
                  will also be marked as reviewed, rather than remaining pending.
                </p>

                <label className="mt-3 flex cursor-pointer items-start gap-2 text-xs text-amber-900">
                  <Checkbox
                    checked={acknowledged}
                    onChange={(event) => setAcknowledged(event.target.checked)}
                    disabled={isSubmitting}
                    className="mt-0.5"
                  />

                  <span>
                    I understand that unselected pending rights will also
                    be marked as reviewed.
                  </span>
                </label>
              </div>
            </>
          )}
        </div>

        <div className="flex justify-end gap-2 border-t border-border/60 pt-4">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            disabled={isSubmitting}
          >
            Cancel
          </Button>

          <Button
            type="button"
            onClick={handleApprove}
            loading={isSubmitting}
            disabled={!canSubmit}
          >
            <CheckCircle2 size={14} className="mr-1.5" />
            Approve Selected
          </Button>
        </div>
      </div>
    </Dialog>
  )
}
