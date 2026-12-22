import axios from 'axios'
import api, { getErrorMessage } from '@/lib/axios'
import { APP_ENV } from '@/lib/env'

export interface OpsProbeResult {
  endpoint: '/api/v1/health' | '/health' | '/ready'
  url: string
  ok: boolean
  status: number | null
  latencyMs: number
  payload: Record<string, unknown> | string | null
  error?: string
}

export interface OpsStatusSnapshot {
  checkedAt: string
  mode: 'live' | 'local-preview'
  apiHealth: OpsProbeResult
  rootHealth: OpsProbeResult
  readiness: OpsProbeResult
}

/**
 * Derive the server origin (without `/api/v1` suffix) so root ops endpoints
 * (`/health`, `/ready`) resolve cleanly against the same backend host.
 */
export function resolveServerOrigin(apiBaseUrl: string): string {
  const trimmed = apiBaseUrl.trim().replace(/\/+$/, '')
  if (!trimmed) return ''
  return trimmed.replace(/\/api(?:\/v\d+)?$/i, '')
}

async function runRootGet(
  endpoint: '/health' | '/ready',
): Promise<OpsProbeResult> {
  const origin = resolveServerOrigin(APP_ENV.apiBaseUrl)
  const url = origin ? `${origin}${endpoint}` : endpoint
  const started = Date.now()

  if (!APP_ENV.apiBaseUrl) {
    return {
      endpoint,
      url,
      ok: true,
      status: 200,
      latencyMs: 0,
      payload: { status: endpoint === '/ready' ? 'ready' : 'ok', mode: 'local-preview' },
    }
  }

  try {
    const response = await axios.get<unknown>(url, { timeout: 8000 })
    const payload =
      response.data && typeof response.data === 'object'
        ? (response.data as Record<string, unknown>)
        : typeof response.data === 'string'
          ? response.data
          : { status: 'ok' }
    return {
      endpoint,
      url,
      ok: response.status >= 200 && response.status < 300,
      status: response.status,
      latencyMs: Date.now() - started,
      payload,
    }
  } catch (err) {
    const status = axios.isAxiosError(err) ? (err.response?.status ?? null) : null
    return {
      endpoint,
      url,
      ok: false,
      status,
      latencyMs: Date.now() - started,
      payload: null,
      error: getErrorMessage(err, `Probe ${endpoint} failed`),
    }
  }
}

export const opsService = {
  /** GET /api/v1/health - Liveness */
  async checkApiHealth(): Promise<OpsProbeResult> {
    const url = APP_ENV.apiBaseUrl ? `${APP_ENV.apiBaseUrl}/health` : '/api/v1/health'
    const started = Date.now()

    if (!APP_ENV.apiBaseUrl) {
      return {
        endpoint: '/api/v1/health',
        url,
        ok: true,
        status: 200,
        latencyMs: 0,
        payload: { status: 'ok', mode: 'local-preview' },
      }
    }

    try {
      const response = await api.get<unknown>('/health', {
        skipAuth: true,
        skipAuthRefresh: true,
        timeout: 8000,
      })
      const payload =
        response.data && typeof response.data === 'object'
          ? (response.data as Record<string, unknown>)
          : typeof response.data === 'string'
            ? response.data
            : { status: 'ok' }
      return {
        endpoint: '/api/v1/health',
        url,
        ok: response.status >= 200 && response.status < 300,
        status: response.status,
        latencyMs: Date.now() - started,
        payload,
      }
    } catch (err) {
      const status = axios.isAxiosError(err) ? (err.response?.status ?? null) : null
      return {
        endpoint: '/api/v1/health',
        url,
        ok: false,
        status,
        latencyMs: Date.now() - started,
        payload: null,
        error: getErrorMessage(err, 'Probe /api/v1/health failed'),
      }
    }
  },

  /** GET /health - Liveness */
  checkRootHealth(): Promise<OpsProbeResult> {
    return runRootGet('/health')
  },

  /** GET /ready - Readiness */
  checkReadiness(): Promise<OpsProbeResult> {
    return runRootGet('/ready')
  },

  async checkAll(): Promise<OpsStatusSnapshot> {
    const [apiHealth, rootHealth, readiness] = await Promise.all([
      opsService.checkApiHealth(),
      opsService.checkRootHealth(),
      opsService.checkReadiness(),
    ])
    return {
      checkedAt: new Date().toISOString(),
      mode: APP_ENV.apiBaseUrl ? 'live' : 'local-preview',
      apiHealth,
      rootHealth,
      readiness,
    }
  },
}
