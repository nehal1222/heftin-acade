
import type { RightOut } from '@/types/catalog'
import type { CustomModuleAudience } from '@/types/custom-modules'

export function normalizeCustomModuleAudience(
  value: string,
): CustomModuleAudience | null {
  const audience = value.toLowerCase()

  if (audience === 'staff' || audience === 'student') {
    return audience
  }

  return null
}

interface AvailableRightsOptions {
  rights: RightOut[]
  moduleCode: string
  audience: CustomModuleAudience
  isOrgAdmin: boolean
  rightsSet: Set<string>
}

export function getAvailableCustomModuleRights({
  rights,
  moduleCode,
  audience,
  isOrgAdmin,
  rightsSet,
}: AvailableRightsOptions): RightOut[] {
  const seen = new Set<string>()
  return rights.filter((right) => {
    if (right.module !== moduleCode) return false
    if (!right.is_active || right.is_platform) return false

    if (normalizeCustomModuleAudience(right.audience) !== audience) {
      return false
    }

    if (!isOrgAdmin && !rightsSet.has(right.code)) {
      return false
    }

    if (seen.has(right.code)) return false
    seen.add(right.code)
    return true
  })
}

export function sanitizeCustomModuleRights({
  rights,
  moduleCode,
  selectedRights,
  audience,
  isOrgAdmin,
  rightsSet,
}: Omit<ValidateRightsOptions, 'isEdit'>): string[] {
  const available = new Set(
    getAvailableCustomModuleRights({
      rights,
      moduleCode,
      audience,
      isOrgAdmin,
      rightsSet,
    }).map((r) => r.code),
  )
  return Array.from(new Set(selectedRights.filter((code) => available.has(code))))
}

interface ValidateRightsOptions {
  rights: RightOut[]
  moduleCode: string
  selectedRights: string[]
  audience: CustomModuleAudience
  isOrgAdmin: boolean
  rightsSet: Set<string>
  isEdit: boolean
}

export function validateCustomModuleRights({
  rights,
  moduleCode,
  selectedRights,
  audience,
  isOrgAdmin,
  rightsSet,
  isEdit,
}: ValidateRightsOptions): {
  valid: boolean
  reason?: string
  rights: string[]
} {
  const uniqueSelected = Array.from(new Set(selectedRights))
  if (uniqueSelected.length === 0) {
    return {
      valid: false,
      reason: 'Select at least one right for this custom module.',
      rights: [],
    }
  }

  const validCodes = new Set(
    rights
      .filter(
        (right) =>
          right.module === moduleCode &&
          right.is_active &&
          !right.is_platform &&
          normalizeCustomModuleAudience(right.audience) === audience,
      )
      .filter(
        (right) =>
          isOrgAdmin ||
          rightsSet.has(right.code) ||
          (isEdit && uniqueSelected.includes(right.code)),
      )
      .map((right) => right.code),
  )

  const payloadRights = uniqueSelected.filter((code) => validCodes.has(code))

  if (payloadRights.length === 0) {
    return {
      valid: false,
      reason:
        'Some selected rights are no longer available. Please review your selection.',
      rights: [],
    }
  }

  return {
    valid: true,
    rights: payloadRights,
  }
}