export function userBasePath(orgId?: string): string {
  return orgId ? `/orgs/${orgId}/users` : '/users'
}

export function roleBasePath(orgId?: string): string {
  return orgId ? `/orgs/${orgId}/roles` : '/roles'
}
