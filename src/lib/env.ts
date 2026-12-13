export type AppEnvironment = 'development' | 'staging' | 'production'

export interface RawEnvInput {
  MODE?: string
  DEV?: boolean
  PROD?: boolean
  VITE_APP_ENV?: string
  VITE_API_BASE_URL?: string
  VITE_ENABLE_TEST_AUTH?: string
  VITE_SIGNUP_URL?: string
  VITE_MAX_UPLOAD_MB?: string
}

export interface ResolvedAppEnv {
  appEnv: AppEnvironment
  apiBaseUrl: string
  enableTestAuth: boolean
  signupUrl: string
  maxUploadMb: number
  isStaging: boolean
  isProduction: boolean
}

export function normalizeApiBaseUrl(raw?: string): string {
  const trimmed = (raw ?? '').trim()
  if (!trimmed) return ''
  return trimmed.replace(/\/+$/, '')
}

export function resolveAppEnv(raw: RawEnvInput): ResolvedAppEnv {
  const explicitEnv = (raw.VITE_APP_ENV ?? '').trim().toLowerCase()
  let appEnv: AppEnvironment = 'development'

  if (explicitEnv === 'production' || explicitEnv === 'prod') {
    appEnv = 'production'
  } else if (explicitEnv === 'staging' || explicitEnv === 'stage') {
    appEnv = 'staging'
  } else if (explicitEnv === 'development' || explicitEnv === 'dev' || explicitEnv === 'local') {
    appEnv = 'development'
  } else if (raw.MODE === 'staging') {
    appEnv = 'staging'
  } else if (raw.PROD && raw.MODE === 'production' && normalizeApiBaseUrl(raw.VITE_API_BASE_URL)) {
    appEnv = 'production'
  }

  const testAuthFlag = (raw.VITE_ENABLE_TEST_AUTH ?? '').trim().toLowerCase()
  const isHostedNonDev = appEnv === 'staging' || appEnv === 'production'
  const enableTestAuth =
    testAuthFlag === 'false'
      ? false
      : testAuthFlag === 'true'
        ? true
        : !isHostedNonDev

  const parsedUploadMb = Number(raw.VITE_MAX_UPLOAD_MB)
  const maxUploadMb =
    Number.isFinite(parsedUploadMb) && parsedUploadMb >= 1 && parsedUploadMb <= 50
      ? Math.round(parsedUploadMb)
      : 15

  const signupUrl = (raw.VITE_SIGNUP_URL ?? '').trim() || '/signup'

  return {
    appEnv,
    apiBaseUrl: normalizeApiBaseUrl(raw.VITE_API_BASE_URL),
    enableTestAuth,
    signupUrl,
    maxUploadMb,
    isStaging: appEnv === 'staging',
    isProduction: appEnv === 'production',
  }
}

const runtimeEnv: RawEnvInput =
  typeof import.meta !== 'undefined' && import.meta.env
    ? (import.meta.env as unknown as RawEnvInput)
    : {}

export const APP_ENV = resolveAppEnv(runtimeEnv)
