export const EMPLOYEE_ID_PATTERN = /^EMP-[A-Z]{2,5}-\d{2,4}$/

export const EMPLOYEE_ID_FORMAT_HINT = 'EMP-XXX-00 (e.g. EMP-ADM-01, EMP-FAC-02)'

export const EMPLOYEE_ID_FORMAT_ERROR =
  'Invalid Employee ID format. Use uppercase EMP-XXX-00 (e.g. EMP-ADM-01, EMP-FAC-02).'

export function isValidEmployeeId(value: string | null | undefined): boolean {
  const trimmed = value?.trim() ?? ''
  if (!trimmed) return true
  return EMPLOYEE_ID_PATTERN.test(trimmed)
}