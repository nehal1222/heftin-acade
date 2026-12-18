import { STORAGE_KEYS } from '@/lib/constants'
import type { AuthTokenResponse } from '@/types/auth'

function getStoredValue(key: string) {
  return localStorage.getItem(key) ?? sessionStorage.getItem(key)
}

export function getAccessToken() {
  return getStoredValue(STORAGE_KEYS.ACCESS_TOKEN)
}

export function getRefreshToken() {
  return getStoredValue(STORAGE_KEYS.REFRESH_TOKEN)
}

export const getStoredAccessToken = getAccessToken
export const getStoredRefreshToken = getRefreshToken

export function isPersistentSession() {
  return Boolean(
    localStorage.getItem(STORAGE_KEYS.ACCESS_TOKEN) ||
    localStorage.getItem(STORAGE_KEYS.REFRESH_TOKEN),
  )
}

export function setTokens(accessToken: string, refreshToken?: string, rememberMe?: boolean) {
  const persistSession = rememberMe ?? Boolean(
    localStorage.getItem(STORAGE_KEYS.ACCESS_TOKEN) ||
    localStorage.getItem(STORAGE_KEYS.REFRESH_TOKEN),
  )
  for (const storage of [localStorage, sessionStorage]) {
    storage.removeItem(STORAGE_KEYS.ACCESS_TOKEN)
    storage.removeItem(STORAGE_KEYS.REFRESH_TOKEN)
  }
  const storage = persistSession ? localStorage : sessionStorage
  storage.setItem(STORAGE_KEYS.ACCESS_TOKEN, accessToken)
  if (refreshToken) storage.setItem(STORAGE_KEYS.REFRESH_TOKEN, refreshToken)
}

export function getStoredSession<T>(): T | null {
  try {
    const raw = getStoredValue(STORAGE_KEYS.USER)
    if (!raw) return null
    return JSON.parse(raw) as T
  } catch {
    return null
  }
}

export function setStoredSession(session: unknown, rememberMe?: boolean) {
  const persistSession = rememberMe ?? isPersistentSession()
  for (const storage of [localStorage, sessionStorage]) {
    try {
      storage.removeItem(STORAGE_KEYS.USER)
    } catch {
      // Ignore storage removal errors
    }
  }
  const storage = persistSession ? localStorage : sessionStorage
  try {
    storage.setItem(STORAGE_KEYS.USER, JSON.stringify(session))
  } catch {
    // Ignore storage quota errors
  }
}

export function setStoredTokens(tokens: AuthTokenResponse, rememberMe?: boolean) {
  setTokens(tokens.access_token, tokens.refresh_token, rememberMe)
}

export function clearAuthStorage() {
  for (const storage of [localStorage, sessionStorage]) {
    storage.removeItem(STORAGE_KEYS.ACCESS_TOKEN)
    storage.removeItem(STORAGE_KEYS.REFRESH_TOKEN)
    storage.removeItem(STORAGE_KEYS.USER)
  }
}

export const clearStoredTokens = clearAuthStorage
