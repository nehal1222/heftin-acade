import axios, {
  type AxiosError,
  type AxiosInstance,
  type InternalAxiosRequestConfig,
} from 'axios'
import { ROUTES, SESSION_KEYS, STORAGE_KEYS } from '@/lib/constants'
import { APP_ENV } from '@/lib/env'
import {
  clearAuthStorage,
  getAccessToken,
  getRefreshToken,
  setTokens,
} from '@/lib/storage'
import { syncSessionAfterRefresh } from '@/lib/session-sync'
import { notifyPasswordChangeRequired } from '@/lib/password-change-sync'
import type { RefreshResponse } from '@/types/auth'

declare module 'axios' {
  export interface AxiosRequestConfig {
    skipAuth?: boolean
    skipAuthRefresh?: boolean
  }
}

type RetryableRequestConfig = InternalAxiosRequestConfig & {
  _authRetry?: boolean
  skipAuth?: boolean
  skipAuthRefresh?: boolean
}

type FlexibleRefreshResponse = Partial<RefreshResponse> & {
  accessToken?: string
  refreshToken?: string
  data?: FlexibleRefreshResponse
}

const api: AxiosInstance = axios.create({
  baseURL: APP_ENV.apiBaseUrl || undefined,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 30000,
})

let refreshRequest: Promise<string> | null = null

api.interceptors.request.use((config) => {
  const customConfig = config as InternalAxiosRequestConfig & {
    skipAuth?: boolean
  }

  if (customConfig.skipAuth) {
    if (config.headers && config.headers.Authorization) {
      delete config.headers.Authorization
    }
    return config
  }

  const accessToken = getAccessToken()

  if (accessToken && !config.headers.Authorization) {
    config.headers.Authorization = `Bearer ${accessToken}`
  }

  return config
})

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as RetryableRequestConfig | undefined
    const url = originalRequest?.url ?? ''
    const responseBody = error.response?.data
    const responseCode = isRecord(responseBody) && typeof responseBody.code === 'string'
      ? responseBody.code
      : isRecord(responseBody) && isRecord(responseBody.detail) && typeof responseBody.detail.code === 'string'
        ? responseBody.detail.code
        : undefined

    if (error.response?.status === 403 && responseCode === 'password_change_required') {
      notifyPasswordChangeRequired()
    }
    const isAuthEndpoint = /(?:^|\/)auth\/(?:login|refresh|logout)(?:\/|$)/.test(url)
    const isPublicEndpoint = Boolean(originalRequest?.skipAuth)
    const isRefreshExempt = Boolean(originalRequest?.skipAuthRefresh)

    if (
      error.response?.status !== 401 ||
      !originalRequest ||
      originalRequest._authRetry ||
      isAuthEndpoint ||
      isPublicEndpoint ||
      isRefreshExempt
    ) {
      return Promise.reject(error)
    }

    originalRequest._authRetry = true

    try {
      const accessToken = await getRefreshedAccessToken()

      originalRequest.headers.Authorization = `Bearer ${accessToken}`

      return api(originalRequest)
    } catch {
      try {
        clearAuthStorage()
      } catch {
        try {
          localStorage.removeItem(STORAGE_KEYS.USER)
        } catch {
          // Continue to login even when browser storage is unavailable.
        }
      }

      if (window.location.pathname !== ROUTES.LOGIN) {
        const returnTo = `${window.location.pathname}${window.location.search}${window.location.hash}`

        try {
          sessionStorage.setItem(SESSION_KEYS.SESSION_EXPIRED, 'true')
        } catch {
          // Continue to login even when session storage is unavailable.
        }

        window.location.replace(
          `${ROUTES.LOGIN}?returnTo=${encodeURIComponent(returnTo)}`,
        )
      }

      return Promise.reject(error)
    }
  },
)

function getRefreshedAccessToken() {
  if (refreshRequest) return refreshRequest

  const refreshToken = getRefreshToken()

  if (!refreshToken) {
    return Promise.reject(new Error('No refresh token is available.'))
  }

  refreshRequest = api
    .post<FlexibleRefreshResponse>(
      '/auth/refresh',
      { refresh_token: refreshToken },
      { skipAuth: true },
    )
    .then(async ({ data }) => {
      const payload = data.data ?? data
      const accessToken = payload.access_token ?? payload.accessToken
      const nextRefreshToken =
        payload.refresh_token ?? payload.refreshToken ?? refreshToken

      if (!accessToken) {
        throw new Error('Refresh response did not include an access token.')
      }

      setTokens(accessToken, nextRefreshToken)
      // Fetch the latest profile and rights using the new access token.
      try {
        await syncSessionAfterRefresh()
      } catch {
        // The rotated token remains valid when a best-effort profile sync fails.
      }
      return accessToken
    })
    .finally(() => {
      refreshRequest = null
    })

  return refreshRequest
}

type ApiErrorBody = {
  message?: unknown
  detail?: unknown
  errors?: unknown
  fields?: unknown
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function getMessage(value: unknown): string | undefined {
  if (typeof value === 'string') return value.trim() || undefined

  if (!Array.isArray(value)) {
    if (isRecord(value)) {
      return getMessage(value.message) ?? getMessage(value.msg)
    }
    return undefined
  }

  const messages = value
    .map(getMessage)
    .filter((message): message is string => Boolean(message))

  return messages.length ? messages.join('; ') : undefined
}

function addFieldError(
  fieldErrors: Record<string, string>,
  field: string,
  value: unknown,
) {
  const message = getMessage(value)

  if (message) {
    fieldErrors[field] = fieldErrors[field]
      ? `${fieldErrors[field]}; ${message}`
      : message
  }
}

function addValidationErrors(
  fieldErrors: Record<string, string>,
  value: unknown,
) {
  if (Array.isArray(value)) {
    for (const item of value) {
      if (!isRecord(item)) continue

      const location = Array.isArray(item.loc) ? item.loc : []

      const field = [...location].reverse().find(
        (part): part is string =>
          typeof part === 'string' &&
          !['body', 'query', 'path', 'header'].includes(part),
      )

      if (field) {
        addFieldError(fieldErrors, field, item.msg ?? item.message)
      }
    }
    return
  }

  if (!isRecord(value)) return

  for (const [field, message] of Object.entries(value)) {
    addFieldError(
      fieldErrors,
      field.split('.').at(-1) ?? field,
      message,
    )
  }
}

export function getFieldErrors(error: unknown): Record<string, string> {
  if (!axios.isAxiosError<ApiErrorBody>(error)) return {}

  const body = error.response?.data

  if (!body || !isRecord(body)) return {}

  const fieldErrors: Record<string, string> = {}

  addValidationErrors(fieldErrors, body.fields)
  addValidationErrors(fieldErrors, body.errors)

  if (isRecord(body.detail)) {
    addValidationErrors(fieldErrors, body.detail.fields)
    addValidationErrors(fieldErrors, body.detail.errors)
  } else {
    addValidationErrors(fieldErrors, body.detail)
  }

  return fieldErrors
}

export function getErrorMessage(
  error: unknown,
  fallback = 'Something went wrong',
): string {
  if (axios.isAxiosError(error)) {
    const body = error.response?.data

    if (error.response?.status === 429) {
      return urlPath(error) === '/contact/'
        ? 'Too many enquiries were submitted. Please try again later.'
        : getMessage(body) ?? 'Too many requests. Try again later.'
    }
    if (isRecord(body)) {
      const serverMsg =
        getMessage(body.message) ??
        getMessage(body.detail) ??
        getMessage(body.error)
      if (serverMsg) return serverMsg
      if (isRecord(body.detail)) {
        const detailMsg = getMessage(body.detail.message) ?? getMessage(body.detail.msg)
        if (detailMsg) return detailMsg
      }
    } else if (typeof body === 'string') {
      const trimmed = body.trim()
      if (trimmed && !trimmed.startsWith('<') && trimmed.length <= 240) {
        return trimmed
      }
    }
    if (error.code === 'ERR_NETWORK' || !error.response) {
      return 'Unable to reach the server. Check your internet connection or API URL.'
    }
    if (error.response?.status === 401 && urlPath(error) === '/auth/login') {
      return 'Invalid email or password. Please check your details and try again.'
    }
    return error.response?.status ? `${fallback} (HTTP ${error.response.status})` : fallback
  }

  if (error instanceof Error && error.message) {
    return error.message
  }

  return fallback
}

function urlPath(error: AxiosError): string {
  const url = error.config?.url ?? ''
  try {
    return new URL(url, api.defaults.baseURL).pathname
  } catch {
    return url.split('?')[0] ?? ''
  }
}

export default api