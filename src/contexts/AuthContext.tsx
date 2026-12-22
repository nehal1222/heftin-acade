import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import axios from 'axios'
import { AuthContext, type AuthContextValue } from '@/contexts/auth-context'
import { normalizeAuthSessionData } from '@/lib/auth-envelope'
import { registerSessionSyncHandler } from '@/lib/session-sync'
import { shouldResync } from '@/lib/session-resync'
import { registerPasswordChangeHandler } from '@/lib/password-change-sync'
import { RIGHTS } from '@/lib/rights'
import {
  getLockedModulesForSession,
  isRightLockedBySuperAdmin,
  ROLE_LOCKS_CHANGED_EVENT,
} from '@/lib/role-locks'
import {
  clearAuthStorage,
  getAccessToken,
  getRefreshToken,
  getStoredSession,
  isPersistentSession,
  setStoredSession,
  setTokens,
} from '@/lib/storage'
import { authService } from '@/services/auth.service'
import { developmentAuthService } from '@/services/development-auth.service'
import type {
  AuthAccess,
  AuthContextLoginResult,
  AuthLoginPayload,
  AuthSessionData,
  AuthUser,
  LoginCredentials,
  MfaVerifyRequest,
  RightCode,
} from '@/types/auth'

type AuthProviderProps = {
  children: ReactNode
}

const DEFAULT_ACCESS: AuthAccess = {
  heftin_admin: false,
  org_admin: false,
  student: false,
  user: false,
}

function assertAccessToken(accessToken: unknown): asserts accessToken is string {
  if (typeof accessToken !== 'string' || !accessToken.trim()) {
    throw new Error('Sign-in failed because the server did not return an access token.')
  }
}

function collectRightCodes(session: AuthSessionData | null): Set<RightCode> {
  const codes = new Set<RightCode>(session?.user.rights ?? [])
  for (const group of session?.rights ?? []) {
    for (const right of group.rights ?? []) {
      if (right.code) codes.add(right.code)
    }
  }
  return codes
}

function getInitialSession(): AuthSessionData | null {
  const token = getAccessToken()
  if (!token) return null
  if (token.startsWith('dev-access:') && !developmentAuthService.isEnabled()) {
    clearAuthStorage()
    return null
  }
  const cached = getStoredSession<AuthSessionData>()
  return cached?.user ? normalizeAuthSessionData(cached) : null
}

export function AuthProvider({ children }: AuthProviderProps) {
  const [session, setSession] = useState<AuthSessionData | null>(() => getInitialSession())
  const [isLoading, setIsLoading] = useState(() => Boolean(getAccessToken()) && !getInitialSession())
  const [sessionError, setSessionError] = useState<string | null>(null)
  const [sessionWarning, setSessionWarning] = useState<string | null>(null)
  const [passwordChangeRequired, setPasswordChangeRequired] = useState(false)
  const [lockRevision, setLockRevision] = useState(0)
  const lastSync = useRef(0)
  const hasSession = Boolean(session)
  const hasInitialSessionRef = useRef(hasSession)

  useEffect(() => {
    const bump = () => setLockRevision((n) => n + 1)
    window.addEventListener(ROLE_LOCKS_CHANGED_EVENT, bump)
    window.addEventListener('storage', bump)
    return () => {
      window.removeEventListener(ROLE_LOCKS_CHANGED_EVENT, bump)
      window.removeEventListener('storage', bump)
    }
  }, [])

  const applySession = useCallback((rawSession: AuthSessionData) => {
    const normalized = normalizeAuthSessionData(rawSession)
    setSession(normalized)
    setStoredSession(normalized)
    return normalized.user
  }, [])

  const reloadMe = useCallback(async (): Promise<AuthUser | null> => {
    if (!getAccessToken()) {
      clearAuthStorage()
      setSession(null)
      setSessionError(null)
      setSessionWarning(null)
      setPasswordChangeRequired(false)
      return null
    }

    try {
      const user = applySession(await authService.getMe())
      setSessionError(null)
      setSessionWarning(null)
      return user
    } catch (error) {
      const response = axios.isAxiosError(error) ? error.response : undefined
      const body = response?.data && typeof response.data === 'object'
        ? (response.data as { code?: unknown; detail?: { code?: unknown } })
        : undefined
      const code = body?.code ?? body?.detail?.code
      if (response?.status === 401) {
        clearAuthStorage()
        setSession(null)
        setSessionError('Your session has expired or is invalid. Please sign in again.')
      } else if (response?.status === 403 && code === 'password_change_required') {
        setPasswordChangeRequired(true)
        setSessionWarning('Change your password to continue using your account.')
      } else {
        setSessionWarning('We could not refresh your account access right now. We will retry shortly.')
      }
      return null
    }
  }, [applySession])

  const retrySession = useCallback(async (): Promise<AuthUser | null> => {
    setIsLoading(true)
    try {
      return await reloadMe()
    } finally {
      setIsLoading(false)
    }
  }, [reloadMe])

  useEffect(() => {
    return registerSessionSyncHandler(async () => {
      const refreshedSession = await authService.getMe({
        skipAuthRefresh: true,
      })

      applySession(refreshedSession)
      setSessionError(null)
    })
  }, [applySession])

  useEffect(() => {
    return registerPasswordChangeHandler(() => setPasswordChangeRequired(true))
  }, [])

  useEffect(() => {
    const resync = () => {
      const now = Date.now()
      if (!shouldResync(now, lastSync.current, 60_000, isLoading, hasSession)) return
      lastSync.current = now
      void reloadMe()
    }
    window.addEventListener('focus', resync)
    document.addEventListener('visibilitychange', resync)
    return () => {
      window.removeEventListener('focus', resync)
      document.removeEventListener('visibilitychange', resync)
    }
  }, [hasSession, isLoading, reloadMe])

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    if (import.meta.env.DEV && params.get('simulate_session_error') === 'true') {
      setSessionError('Session verification failed: authentication token is invalid.')
      setIsLoading(false)
      return
    }

    if (hasInitialSessionRef.current) {
      void reloadMe()
    } else {
      void retrySession()
    }
  }, [reloadMe, retrySession])

  const completeAuthenticatedLogin = useCallback(
    async (loginData: AuthLoginPayload, rememberMe = true): Promise<AuthUser> => {
      assertAccessToken(loginData.token.access_token)
      setTokens(
        loginData.token.access_token,
        loginData.token.refresh_token,
        rememberMe,
      )

      let nextSession = normalizeAuthSessionData(loginData)
      try {
        nextSession = normalizeAuthSessionData(await authService.getMe(), nextSession)
      } catch {
        // The login envelope is a complete session contract and remains usable
        // if /auth/me is temporarily unavailable.
      }

      setSession(nextSession)
      setStoredSession(nextSession, rememberMe)
      return nextSession.user
    },
    [],
  )

  const login = useCallback(
    async (
      credentials: LoginCredentials,
      rememberMe = true,
    ): Promise<AuthContextLoginResult> => {
      setSessionError(null)
      setSessionWarning(null)
      setPasswordChangeRequired(false)
      clearAuthStorage()

      try {
        const result = await authService.attemptLogin(credentials)
        if (result.status === 'mfa_required') {
          return { status: 'mfa_required', mfa: result.mfa }
        }
        const user = await completeAuthenticatedLogin(result.session, rememberMe)
        return { status: 'authenticated', user }
      } catch (error) {
        clearAuthStorage()
        setSession(null)
        throw error
      }
    },
    [completeAuthenticatedLogin],
  )

  const verifyMfa = useCallback(
    async (payload: MfaVerifyRequest, rememberMe = true): Promise<AuthUser> => {
      setSessionError(null)
      setSessionWarning(null)
      setPasswordChangeRequired(false)
      try {
        const loginData = await authService.verifyMfa(payload)
        return await completeAuthenticatedLogin(loginData, rememberMe)
      } catch (error) {
        clearAuthStorage()
        setSession(null)
        throw error
      }
    },
    [completeAuthenticatedLogin],
  )

  const completeMfaSession = useCallback(
    async (loginData: AuthLoginPayload, rememberMe = true): Promise<AuthUser> => {
      setSessionError(null)
      setSessionWarning(null)
      setPasswordChangeRequired(false)
      try {
        return await completeAuthenticatedLogin(loginData, rememberMe)
      } catch (error) {
        clearAuthStorage()
        setSession(null)
        throw error
      }
    },
    [completeAuthenticatedLogin],
  )

  const logout = useCallback(async () => {
    try {
      await authService.logout()
    } finally {
      clearAuthStorage()
      setSession(null)
      setSessionError(null)
      setSessionWarning(null)
      setPasswordChangeRequired(false)
    }
  }, [])

  const refreshSession = useCallback(async () => {
    const refreshToken = getRefreshToken()
    if (!refreshToken) throw new Error('No refresh token is available.')

    const tokens = await authService.refresh({ refresh_token: refreshToken })
    setTokens(tokens.access_token, tokens.refresh_token, isPersistentSession())
    applySession(await authService.getMe({ skipAuthRefresh: true }))
    setSessionError(null)
  }, [applySession])

  const triggerSessionError = useCallback((message?: string | null) => {
    setSessionError(
      message ?? 'Session verification failed: authentication token has expired or is invalid.',
    )
  }, [])

  const clearSessionError = useCallback(() => setSessionError(null), [])
  const clearPasswordChangeRequired = useCallback(() => setPasswordChangeRequired(false), [])
  const isSuperAdmin = Boolean(session?.access?.heftin_admin)

  const lockedModules = useMemo(() => {
    void lockRevision
    return getLockedModulesForSession(session)
  }, [session, lockRevision])

  const rightsSet = useMemo(() => {
    const raw = collectRightCodes(session)
    if (isSuperAdmin) {
      for (const rightCode of Object.values(RIGHTS)) {
        raw.add(rightCode)
      }
      return raw
    }
    if (lockedModules.length === 0) return raw
    const filtered = new Set<RightCode>()
    for (const rightCode of raw) {
      if (!isRightLockedBySuperAdmin(rightCode, lockedModules)) {
        filtered.add(rightCode)
      }
    }
    return filtered
  }, [session, isSuperAdmin, lockedModules])

  const hasRight = useCallback(
    (rightCode: RightCode) => isSuperAdmin || rightsSet.has(rightCode),
    [isSuperAdmin, rightsSet],
  )
  const hasAnyRight = useCallback(
    (rightCodes: RightCode[]) =>
      rightCodes.length > 0 &&
      (isSuperAdmin || rightCodes.some((right) => rightsSet.has(right))),
    [isSuperAdmin, rightsSet],
  )
  const hasAllRights = useCallback(
    (rightCodes: RightCode[]) =>
      isSuperAdmin || rightCodes.every((right) => rightsSet.has(right)),
    [isSuperAdmin, rightsSet],
  )

  const value = useMemo<AuthContextValue>(
    () => ({
      user: session?.user ?? null,
      role: session?.role ?? null,
      scopes: session?.scopes ?? [],
      subjects: session?.subjects ?? [],
      access: session?.access ?? DEFAULT_ACCESS,
      rightGroups: session?.rights ?? [],
      rightsSet,
      lockedModules,
      isAuthenticated: Boolean(session?.user),
      isLoading,
      isLoadingSession: isLoading,
      sessionError,
      sessionWarning,
      passwordChangeRequired,
      login,
      verifyMfa,
      completeMfaSession,
      logout,
      refreshSession,
      reloadMe,
      retrySession,
      triggerSessionError,
      clearSessionError,
      clearPasswordChangeRequired,
      hasRight,
      hasAnyRight,
      hasAllRights,
    }),
    [
      session,
      rightsSet,
      lockedModules,
      isLoading,
      sessionError,
      sessionWarning,
      passwordChangeRequired,
      login,
      verifyMfa,
      completeMfaSession,
      logout,
      refreshSession,
      reloadMe,
      retrySession,
      triggerSessionError,
      clearSessionError,
      clearPasswordChangeRequired,
      hasRight,
      hasAnyRight,
      hasAllRights,
    ],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}