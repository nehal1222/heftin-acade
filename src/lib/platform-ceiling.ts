import type { PlatformModule } from '@/types/rights'

export function createCeilingUpdatePayload(
  modules: readonly string[],
  expectedRevision: number,
) {
  return {
    modules: [...modules],
    expected_revision: expectedRevision,
  }
}

export function getAvailableCeilingModules(
  modules: readonly PlatformModule[],
  selectedModules: readonly string[],
) {
  return modules.filter(
    (module) =>
      (module.kind === 'subject' || module.kind === 'capability') &&
      (module.is_active || selectedModules.includes(module.code)),
  )
}

export function getRemovedModuleCodes(
  currentModules: readonly string[],
  selectedModules: readonly string[],
) {
  const selected = new Set(selectedModules)
  return currentModules.filter((code) => !selected.has(code))
}

export function isRevisionConflict(error: unknown) {
  if (typeof error !== 'object' || error === null || !('response' in error)) {
    return false
  }

  const response = error.response
  return (
    typeof response === 'object' &&
    response !== null &&
    'status' in response &&
    response.status === 409
  )
}
