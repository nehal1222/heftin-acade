import api from '@/lib/axios'
import { ENTITLEMENT_BUNDLES } from '@/lib/entitlement-bundles'
import { listAll } from '@/lib/pagination'
import { TENANT_CEILING_MODULES } from '@/lib/rights'
import { getAccessToken } from '@/lib/storage'
import { developmentAuthService } from '@/services/development-auth.service'
import { organizationService } from '@/services/organization.service'
import type {
  BundleCopyIn,
  BundleFromOrgIn,
  BundleIn,
  BundleListParams,
  BundleModule,
  BundleOut,
  BundlePage,
} from '@/types/module-bundle'

const LOCAL_BUNDLES_KEY = 'heftin_module_bundles_v1'

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function unwrapPayload<T>(raw: unknown): T {
  if (isRecord(raw) && 'data' in raw && raw.data !== undefined && raw.data !== null) {
    return raw.data as T
  }
  return raw as T
}

function normalizeBundleModule(raw: unknown): BundleModule | null {
  if (typeof raw === 'string' && raw.trim()) {
    const code = raw.trim()
    const meta = TENANT_CEILING_MODULES.find((item) => item.code === code)
    return {
      code,
      display_name: meta?.display_name ?? code,
      kind: meta?.kind ?? 'capability',
    }
  }
  if (!isRecord(raw)) return null
  const code = typeof raw.code === 'string' ? raw.code.trim() : ''
  if (!code) return null
  const meta = TENANT_CEILING_MODULES.find((item) => item.code === code)
  return {
    code,
    display_name:
      typeof raw.display_name === 'string' && raw.display_name.trim()
        ? raw.display_name.trim()
        : meta?.display_name ?? code,
    kind:
      typeof raw.kind === 'string' && raw.kind.trim()
        ? raw.kind.trim()
        : meta?.kind ?? 'capability',
  }
}

export function normalizeBundle(raw: unknown): BundleOut {
  const r = unwrapPayload<Record<string, unknown>>(raw)
  const rawModules = Array.isArray(r?.modules) ? r.modules : []
  const modules = rawModules
    .map(normalizeBundleModule)
    .filter((item): item is BundleModule => item !== null)
  const now = new Date().toISOString()

  return {
    id: typeof r?.id === 'string' ? r.id : `bundle-${Date.now()}`,
    name: typeof r?.name === 'string' ? r.name : 'Untitled Bundle',
    description: typeof r?.description === 'string' ? r.description : null,
    modules,
    is_active: typeof r?.is_active === 'boolean' ? r.is_active : true,
    created_at: typeof r?.created_at === 'string' ? r.created_at : now,
    updated_at: typeof r?.updated_at === 'string' ? r.updated_at : now,
  }
}

function toBundleModules(moduleCodes: string[]): BundleModule[] {
  const unique = Array.from(new Set(moduleCodes.map((c) => c.trim()).filter(Boolean)))
  return unique.map((code) => {
    const meta = TENANT_CEILING_MODULES.find((item) => item.code === code)
    return {
      code,
      display_name: meta?.display_name ?? code,
      kind: meta?.kind ?? 'capability',
    }
  })
}

function seedLocalBundles(): BundleOut[] {
  const now = new Date().toISOString()
  return ENTITLEMENT_BUNDLES.map((b) => ({
    id: b.id,
    name: b.name,
    description: b.description,
    modules: toBundleModules(b.modules),
    is_active: true,
    created_at: now,
    updated_at: now,
  }))
}

function readLocalBundles(): BundleOut[] {
  try {
    const raw = localStorage.getItem(LOCAL_BUNDLES_KEY)
    if (!raw) {
      const seeded = seedLocalBundles()
      localStorage.setItem(LOCAL_BUNDLES_KEY, JSON.stringify(seeded))
      return seeded
    }
    const parsed = JSON.parse(raw)
    if (Array.isArray(parsed)) {
      return parsed.map(normalizeBundle)
    }
  } catch {
    // Ignore storage parse failure and fall back to seeded bundles.
  }
  return seedLocalBundles()
}

function writeLocalBundles(items: BundleOut[]): BundleOut[] {
  try {
    localStorage.setItem(LOCAL_BUNDLES_KEY, JSON.stringify(items))
  } catch {
    // Ignore storage write failure in restricted contexts.
  }
  return items
}

export const moduleBundleService = {
  /** GET /api/v1/module-bundles/ -- Required right: platform.catalog.view */
  async listBundles(params?: BundleListParams): Promise<BundlePage> {
    if (developmentAuthService.shouldUseLocalStore(getAccessToken())) {
      let items = readLocalBundles()
      if (typeof params?.is_active === 'boolean') {
        items = items.filter((b) => b.is_active === params.is_active)
      }
      const q = params?.search?.trim().toLowerCase()
      if (q) {
        items = items.filter((b) => b.name.toLowerCase().includes(q))
      }
      const total = items.length
      const skip = Math.max(0, params?.skip ?? 0)
      const limit = Math.max(1, params?.limit ?? 50)
      return {
        total,
        items: items.slice(skip, skip + limit),
      }
    }

    const query: Record<string, unknown> = {
      skip: params?.skip ?? 0,
      limit: params?.limit ?? 50,
    }
    if (typeof params?.is_active === 'boolean') {
      query.is_active = params.is_active
    }
    if (params?.search?.trim()) {
      query.search = params.search.trim()
    }

    const { data } = await api.get<unknown>('/module-bundles/', { params: query })
    const payload = unwrapPayload<unknown>(data)
    if (Array.isArray(payload)) {
      const normalized = payload.map(normalizeBundle)
      return { total: normalized.length, items: normalized }
    }
    if (isRecord(payload) && Array.isArray(payload.items)) {
      const normalized = payload.items.map(normalizeBundle)
      return {
        total: typeof payload.total === 'number' ? payload.total : normalized.length,
        items: normalized,
      }
    }
    return { total: 0, items: [] }
  },

  async listAllBundles(params?: Omit<BundleListParams, 'skip' | 'limit'>): Promise<BundleOut[]> {
    return listAll(async (skip, limit) => {
      return moduleBundleService.listBundles({ ...params, skip, limit })
    })
  },

  /** GET /api/v1/module-bundles/{bundle_id} -- Required right: platform.catalog.view */
  async getBundle(bundleId: string): Promise<BundleOut> {
    if (developmentAuthService.shouldUseLocalStore(getAccessToken())) {
      const found = readLocalBundles().find((b) => b.id === bundleId)
      if (!found) {
        throw new Error('Bundle not found.')
      }
      return found
    }

    const { data } = await api.get<unknown>(`/module-bundles/${bundleId}`)
    return normalizeBundle(data)
  },

  /** POST /api/v1/module-bundles/ -- Required right: platform.ceilings.edit */
  async createBundle(payload: BundleIn): Promise<BundleOut> {
    const cleanPayload: BundleIn = {
      name: payload.name.trim(),
      description: payload.description?.trim() || null,
      module_codes: Array.from(new Set(payload.module_codes.map((c) => c.trim()).filter(Boolean))),
    }

    if (developmentAuthService.shouldUseLocalStore(getAccessToken())) {
      const now = new Date().toISOString()
      const created: BundleOut = {
        id: `bundle-${Date.now()}`,
        name: cleanPayload.name,
        description: cleanPayload.description ?? null,
        modules: toBundleModules(cleanPayload.module_codes),
        is_active: true,
        created_at: now,
        updated_at: now,
      }
      const existing = readLocalBundles()
      writeLocalBundles([created, ...existing])
      return created
    }

    const { data } = await api.post<unknown>('/module-bundles/', cleanPayload)
    return normalizeBundle(data)
  },

  /** PUT /api/v1/module-bundles/{bundle_id} -- Required right: platform.ceilings.edit */
  async updateBundle(bundleId: string, payload: BundleIn): Promise<BundleOut> {
    const cleanPayload: BundleIn = {
      name: payload.name.trim(),
      description: payload.description?.trim() || null,
      module_codes: Array.from(new Set(payload.module_codes.map((c) => c.trim()).filter(Boolean))),
    }

    if (developmentAuthService.shouldUseLocalStore(getAccessToken())) {
      const now = new Date().toISOString()
      const existing = readLocalBundles()
      let updated: BundleOut | null = null
      const next = existing.map((b) => {
        if (b.id !== bundleId) return b
        updated = {
          ...b,
          name: cleanPayload.name,
          description: cleanPayload.description ?? null,
          modules: toBundleModules(cleanPayload.module_codes),
          updated_at: now,
        }
        return updated
      })
      if (!updated) throw new Error('Bundle not found.')
      writeLocalBundles(next)
      return updated
    }

    const { data } = await api.put<unknown>(`/module-bundles/${bundleId}`, cleanPayload)
    return normalizeBundle(data)
  },

  /** POST /api/v1/module-bundles/{bundle_id}/copy -- Required right: platform.ceilings.edit */
  async copyBundle(bundleId: string, payload: BundleCopyIn): Promise<BundleOut> {
    const cleanPayload: BundleCopyIn = { name: payload.name.trim() }

    if (developmentAuthService.shouldUseLocalStore(getAccessToken())) {
      const existing = readLocalBundles()
      const source = existing.find((b) => b.id === bundleId)
      if (!source) throw new Error('Source bundle not found.')
      const now = new Date().toISOString()
      const copied: BundleOut = {
        ...source,
        id: `bundle-${Date.now()}`,
        name: cleanPayload.name,
        created_at: now,
        updated_at: now,
      }
      writeLocalBundles([copied, ...existing])
      return copied
    }

    const { data } = await api.post<unknown>(`/module-bundles/${bundleId}/copy`, cleanPayload)
    return normalizeBundle(data)
  },

  /** POST /api/v1/module-bundles/from-org/{org_id} -- Required right: platform.ceilings.edit */
  async bundleFromOrg(orgId: string, payload: BundleFromOrgIn): Promise<BundleOut> {
    const cleanPayload: BundleFromOrgIn = {
      name: payload.name.trim(),
      description: payload.description?.trim() || null,
    }

    if (developmentAuthService.shouldUseLocalStore(getAccessToken())) {
      const ceiling = await organizationService.getCeiling(orgId)
      const now = new Date().toISOString()
      const created: BundleOut = {
        id: `bundle-${Date.now()}`,
        name: cleanPayload.name,
        description: cleanPayload.description ?? null,
        modules: toBundleModules(ceiling.modules),
        is_active: true,
        created_at: now,
        updated_at: now,
      }
      const existing = readLocalBundles()
      writeLocalBundles([created, ...existing])
      return created
    }

    const { data } = await api.post<unknown>(`/module-bundles/from-org/${orgId}`, cleanPayload)
    return normalizeBundle(data)
  },

  /** PATCH /api/v1/module-bundles/{bundle_id}/activate -- Required right: platform.ceilings.edit */
  async activateBundle(bundleId: string): Promise<BundleOut> {
    if (developmentAuthService.shouldUseLocalStore(getAccessToken())) {
      const now = new Date().toISOString()
      const existing = readLocalBundles()
      let updated: BundleOut | null = null
      const next = existing.map((b) => {
        if (b.id !== bundleId) return b
        updated = { ...b, is_active: true, updated_at: now }
        return updated
      })
      if (!updated) throw new Error('Bundle not found.')
      writeLocalBundles(next)
      return updated
    }

    const { data } = await api.patch<unknown>(`/module-bundles/${bundleId}/activate`)
    return normalizeBundle(data)
  },

  /** PATCH /api/v1/module-bundles/{bundle_id}/deactivate -- Required right: platform.ceilings.edit */
  async deactivateBundle(bundleId: string): Promise<BundleOut> {
    if (developmentAuthService.shouldUseLocalStore(getAccessToken())) {
      const now = new Date().toISOString()
      const existing = readLocalBundles()
      let updated: BundleOut | null = null
      const next = existing.map((b) => {
        if (b.id !== bundleId) return b
        updated = { ...b, is_active: false, updated_at: now }
        return updated
      })
      if (!updated) throw new Error('Bundle not found.')
      writeLocalBundles(next)
      return updated
    }

    const { data } = await api.patch<unknown>(`/module-bundles/${bundleId}/deactivate`)
    return normalizeBundle(data)
  },
}
