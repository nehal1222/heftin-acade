export const MOBILE_NUMBER_PATTERN = /^\+91\d{10}$/

export const MOBILE_FORMAT_HINT = '+91 followed by 10 digits (e.g. +91 98100 10001)'

export const MOBILE_FORMAT_ERROR =
  'Mobile number must include +91 followed by 10 digits (e.g. +91 98100 10001).'

export function compactMobileNumber(value: string | null | undefined): string {
  return (value ?? '').trim().replace(/[\s-]+/g, '')
}

export function isValidIndianMobile(
  value: string | null | undefined,
  required = false,
): boolean {
  const trimmed = value?.trim() ?? ''
  if (!trimmed) return !required
  return MOBILE_NUMBER_PATTERN.test(compactMobileNumber(trimmed))
}

export function normalizeIndianMobile(value: string | null | undefined): string | null {
  const trimmed = value?.trim() ?? ''
  if (!trimmed) return null
  const compact = compactMobileNumber(trimmed)
  if (!MOBILE_NUMBER_PATTERN.test(compact)) return trimmed
  const digits = compact.slice(3)
  return `+91 ${digits.slice(0, 5)} ${digits.slice(5)}`
}