const RESERVED_ROLE_NAMES = new Set(['org_admin', 'heftin_admin', 'super_admin', 'platform_admin'])

export function slugifyRoleName(displayName: string): string {
  const slug = displayName.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').replace(/^[^a-z]+/, '')
  return slug.slice(0, 50) || 'custom_admin'
}

export function isReservedRoleName(name: string) {
  return RESERVED_ROLE_NAMES.has(name)
}
