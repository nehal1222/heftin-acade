import type { RoleModule } from '@/types/roles'

export function buildRoleModulesPayload(
  existing: readonly RoleModule[],
  selections: readonly RoleModule[],
): RoleModule[] {
  return [
    ...existing.filter((module) => module.custom_module_id !== null),
    ...selections.filter((module) => module.custom_module_id === null),
  ]
}
