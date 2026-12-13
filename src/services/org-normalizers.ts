import type { ModuleOut } from '@/types/catalog'
import type { CeilingModuleItem, ModuleRecord, OrganizationCeiling, OrganizationRecord } from '@/types/org'
import type { CeilingOut, OrganizationOut } from '@/types/organization'

export class RevisionConflictError extends Error {
  readonly code = 'revision_conflict'
  readonly status = 409

  constructor(
    message = 'The module ceiling was modified by another admin. Reload the latest revision before saving.',
  ) {
    super(message)
    this.name = 'RevisionConflictError'
  }
}

export type GroupedModuleEntry = {
  code: string
  displayName: string
  group: 'subject' | 'capability'
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function unwrapPayload(raw: unknown): unknown {
  if (isRecord(raw) && 'data' in raw && raw.data !== undefined) {
    return raw.data
  }
  return raw
}

function isOrganizationOut(value: unknown): value is OrganizationOut {
  if (!isRecord(value)) return false
  return (
    typeof value.id === 'string' &&
    typeof value.name === 'string' &&
    typeof value.slug === 'string'
  )
}

export function unwrapCreatedOrganization(data: unknown): OrganizationOut {
  const root = isRecord(data) && isRecord(data.data) ? data.data : data
  if (isRecord(root) && isOrganizationOut(root.organization)) {
    return root.organization
  }
  if (isOrganizationOut(root)) {
    return root
  }
  throw new Error('Organization creation response has an unexpected format.')
}

export function normalizeCreatedOrganization(raw: unknown): OrganizationOut {
  const organization = unwrapCreatedOrganization(raw)

  if (
    typeof organization.account_id !== 'string' ||
    typeof organization.org_type !== 'string' ||
    typeof organization.is_active !== 'boolean' ||
    typeof organization.ceiling_revision !== 'number' ||
    !isRecord(organization.modules) ||
    typeof organization.modules.standard !== 'number' ||
    typeof organization.modules.custom !== 'number' ||
    typeof organization.created_at !== 'string' ||
    typeof organization.updated_at !== 'string'
  ) {
    throw new Error('Organization creation response has an unexpected format.')
  }

  return organization
}

export function extractList<T>(data: unknown): T[] {
  const payload = unwrapPayload(data)
  if (Array.isArray(payload)) {
    return payload as T[]
  }
  if (isRecord(payload)) {
    if (Array.isArray(payload.items)) {
      return payload.items as T[]
    }
    if (Array.isArray(payload.modules)) {
      return payload.modules as T[]
    }
    if (Array.isArray(payload.results)) {
      return payload.results as T[]
    }
  }
  return []
}

export function extractOrganizationId(data: unknown): string | null {
  const root = unwrapPayload(data)
  if (!isRecord(root)) return null

  const org = isRecord(root.organization) ? root.organization : root
  const rawId = org.id ?? org.org_id ?? org.organization_id
  if (typeof rawId === 'string' && rawId.trim()) return rawId.trim()
  if (typeof rawId === 'number') return String(rawId)
  return null
}

export function normalizeModule(raw: unknown): ModuleRecord | null {
  if (typeof raw === 'string') {
    const code = raw.trim()
    if (!code) return null
    return {
      id: code,
      code,
      display_name: code,
      kind: 'capability',
      is_active: true,
    }
  }

  if (!isRecord(raw)) return null
  const code = typeof raw.code === 'string' ? raw.code.trim() : ''
  const id =
    typeof raw.id === 'string' && raw.id.trim().length > 0
      ? raw.id.trim()
      : code
  if (!code || !id) return null

  const displayName =
    typeof raw.display_name === 'string' && raw.display_name.trim().length > 0
      ? raw.display_name.trim()
      : typeof raw.name === 'string' && raw.name.trim().length > 0
      ? raw.name.trim()
      : code

  const kind = typeof raw.kind === 'string' && raw.kind.length > 0 ? raw.kind : 'capability'
  const isActive = typeof raw.is_active === 'boolean' ? raw.is_active : true

  return {
    id,
    code,
    display_name: displayName,
    kind,
    description: typeof raw.description === 'string' ? raw.description : null,
    subject_bound: typeof raw.subject_bound === 'boolean' ? raw.subject_bound : undefined,
    sort_order: typeof raw.sort_order === 'number' ? raw.sort_order : undefined,
    is_active: isActive,
    category: typeof raw.category === 'string' ? raw.category : null,
    name: displayName,
    enabled: isActive,
  }
}

function normalizeCeilingItem(raw: unknown, defaultKind: string): CeilingModuleItem | null {
  if (typeof raw === 'string') {
    const code = raw.trim()
    if (!code) return null
    return {
      code,
      display_name: code,
      kind: defaultKind,
      is_active: true,
    }
  }

  if (!isRecord(raw)) return null
  const code = typeof raw.code === 'string' ? raw.code.trim() : ''
  if (!code) return null

  const displayName =
    typeof raw.display_name === 'string' && raw.display_name.trim().length > 0
      ? raw.display_name.trim()
      : typeof raw.name === 'string' && raw.name.trim().length > 0
      ? raw.name.trim()
      : code

  const kind = typeof raw.kind === 'string' && raw.kind.length > 0 ? raw.kind : defaultKind
  const isActive = typeof raw.is_active === 'boolean' ? raw.is_active : true

  return {
    code,
    display_name: displayName,
    kind,
    is_active: isActive,
  }
}

export function normalizeOrganization(raw: unknown): OrganizationRecord {
  const root = isRecord(raw) && isRecord(raw.data) ? raw.data : raw
  const record = isRecord(root) && isRecord(root.organization) ? root.organization : root
  const rec = isRecord(record) ? record : {}

  const id =
    typeof rec.id === 'string' && rec.id.length > 0
      ? rec.id
      : typeof rec.org_id === 'string' && rec.org_id.length > 0
      ? rec.org_id
      : 'unknown-org'

  return {
    id,
    account_id: typeof rec.account_id === 'string' ? rec.account_id : undefined,
    name: typeof rec.name === 'string' ? rec.name : id,
    slug: typeof rec.slug === 'string' ? rec.slug : undefined,
    org_type: typeof rec.org_type === 'string' ? rec.org_type : 'institute',
    is_active: typeof rec.is_active === 'boolean' ? rec.is_active : true,
    ceiling_revision: typeof rec.ceiling_revision === 'number' ? rec.ceiling_revision : 1,
    status: typeof rec.status === 'string' ? rec.status : undefined,
    exam_focus: typeof rec.exam_focus === 'string' ? rec.exam_focus : undefined,
  }
}

export function parseCeilingResponse(
  orgId: string,
  data: unknown,
  fallbackRevision = 0,
): OrganizationCeiling {
  const root = isRecord(data) && isRecord(data.data) ? data.data : data
  const record = isRecord(root) ? root : {}

  const subjects = (Array.isArray(record.subjects) ? record.subjects : [])
    .map((item: unknown) => normalizeCeilingItem(item, 'subject'))
    .filter((item): item is CeilingModuleItem => item !== null)

  const capabilities = (Array.isArray(record.capabilities) ? record.capabilities : [])
    .map((item: unknown) => normalizeCeilingItem(item, 'capability'))
    .filter((item): item is CeilingModuleItem => item !== null)

  const explicitModules = (Array.isArray(record.modules) ? record.modules : [])
    .map((item: unknown) => normalizeCeilingItem(item, 'capability'))
    .filter((item): item is CeilingModuleItem => item !== null)

  const mergedByCode = new Map<string, CeilingModuleItem>()
  for (const mod of [...subjects, ...capabilities, ...explicitModules]) {
    mergedByCode.set(mod.code, mod)
  }

  const revision =
    typeof record.revision === 'number' ? record.revision : fallbackRevision

  const resolvedOrgId =
    typeof record.org_id === 'string' && record.org_id.length > 0
      ? record.org_id
      : orgId

  return {
    org_id: resolvedOrgId,
    revision,
    subjects,
    capabilities,
    modules: Array.from(mergedByCode.values()),
  }
}

export function resolveModuleGroups(
  catalogModules: ModuleOut[],
  ceilingData: CeilingOut | null,
): { subjects: GroupedModuleEntry[]; capabilities: GroupedModuleEntry[] } {
  const subjectsMap = new Map<string, GroupedModuleEntry>()
  const capabilitiesMap = new Map<string, GroupedModuleEntry>()

  for (const mod of catalogModules) {
    if (!mod?.code) continue
    const isSubject = mod.kind === 'subject'
    const entry: GroupedModuleEntry = {
      code: mod.code,
      displayName: mod.display_name || mod.code,
      group: isSubject ? 'subject' : 'capability',
    }
    if (isSubject) {
      capabilitiesMap.delete(entry.code)
      subjectsMap.set(entry.code, entry)
    } else {
      subjectsMap.delete(entry.code)
      capabilitiesMap.set(entry.code, entry)
    }
  }

  for (const mod of ceilingData?.subjects ?? []) {
    if (!mod?.code) continue
    capabilitiesMap.delete(mod.code)
    subjectsMap.set(mod.code, {
      code: mod.code,
      displayName: mod.display_name || mod.code,
      group: 'subject',
    })
  }

  for (const mod of ceilingData?.capabilities ?? []) {
    if (!mod?.code) continue
    subjectsMap.delete(mod.code)
    capabilitiesMap.set(mod.code, {
      code: mod.code,
      displayName: mod.display_name || mod.code,
      group: 'capability',
    })
  }

  for (const code of ceilingData?.modules ?? []) {
    if (!code || subjectsMap.has(code) || capabilitiesMap.has(code)) continue
    capabilitiesMap.set(code, {
      code,
      displayName: code,
      group: 'capability',
    })
  }

  return {
    subjects: Array.from(subjectsMap.values()),
    capabilities: Array.from(capabilitiesMap.values()),
  }
}
