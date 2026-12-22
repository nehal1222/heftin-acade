import axios from 'axios'
import api from '@/lib/axios'
import {
  buildLogoutPayload,
  normalizeAuthSessionData,
  normalizeAuthTokenResponse,
  normalizeLoginEnvelope,
} from '@/lib/auth-envelope'
import { APP_ENV } from '@/lib/env'
import { clearAuthStorage, getAccessToken, getRefreshToken } from '@/lib/storage'
import { developmentAuthService } from '@/services/development-auth.service'
import type {
  AuthLoginPayload,
  AuthSessionData,
  AuthTokenResponse,
  AuthUser,
  ChangePasswordRequest,
  ForgotPasswordRequest,
  IndividualProfileUpdateRequest,
  IndividualRegisterRequest,
  IndividualRegisterResponse,
  IndividualVerifyRequest,
  LoginRequest,
  RefreshRequest,
  ResetPasswordRequest,
} from '@/types/auth'

type GetMeOptions = {
  skipAuthRefresh?: boolean
}

export const authService = {
  async login(payload: LoginRequest): Promise<AuthLoginPayload> {
    const hasBackendApi = Boolean(APP_ENV.apiBaseUrl)
    const isDevMode = !APP_ENV.isStaging && !APP_ENV.isProduction

    if (hasBackendApi) {
      try {
        const { data } = await api.post('/auth/login', payload, { skipAuth: true })
        return normalizeLoginEnvelope(data).data
      } catch (backendError) {
        const isUnreachable =
          axios.isAxiosError(backendError) &&
          (backendError.code === 'ERR_NETWORK' || !backendError.response)
        if (developmentAuthService.isEnabled() || (isDevMode && isUnreachable)) {
          const fallbackResponse = developmentAuthService.login(payload, {
            allowDevFallback: isDevMode && isUnreachable,
          })
          if (fallbackResponse) {
            return normalizeLoginEnvelope(fallbackResponse).data
          }
        }
        throw backendError
      }
    }

    if (developmentAuthService.isEnabled() || isDevMode) {
      const developmentResponse = developmentAuthService.login(payload, {
        allowDevFallback: isDevMode,
      })
      if (developmentResponse) {
        return normalizeLoginEnvelope(developmentResponse).data
      }
      throw new Error(
        'Invalid email, mobile number, or password. Check your credentials or use a quick sign-in role below.',
      )
    }

    throw new Error(
      'No backend API URL is configured (VITE_API_BASE_URL is empty) and local test auth is disabled. Set VITE_ENABLE_TEST_AUTH=true or configure VITE_API_BASE_URL in .env.local.',
    )
  },

  async refresh(payload?: RefreshRequest): Promise<AuthTokenResponse> {
    const refreshToken = payload?.refresh_token ?? getRefreshToken()
    if (!refreshToken) throw new Error('No refresh token is available.')

    const developmentResponse = developmentAuthService.refresh(refreshToken)
    if (developmentResponse) return normalizeAuthTokenResponse(developmentResponse)

    const { data } = await api.post(
      '/auth/refresh',
      { refresh_token: refreshToken },
      { skipAuth: true },
    )
    return normalizeAuthTokenResponse(data, { refresh_token: refreshToken })
  },

  async logout(): Promise<void> {
    const isDevelopmentSession = developmentAuthService.isAccessToken(getAccessToken())
    const refreshToken = getRefreshToken()

    try {
      if (!isDevelopmentSession && refreshToken && APP_ENV.apiBaseUrl) {
        await api.post('/auth/logout', buildLogoutPayload(refreshToken))
      }
    } catch {
      // Local session cleanup must still complete when the server is unavailable.
    } finally {
      clearAuthStorage()
    }
  },

  async getMe(options: GetMeOptions = {}): Promise<AuthSessionData> {
    const developmentSession = developmentAuthService.getMe(getAccessToken())
    if (developmentSession) return normalizeAuthSessionData(developmentSession)

    const { data } = await api.get('/auth/me', {
      skipAuthRefresh: options.skipAuthRefresh,
    })
    return normalizeAuthSessionData(data)
  },

  async forgotPassword(
    payload: ForgotPasswordRequest,
  ): Promise<{ message: string; preview_reset_url?: string }> {
    if (!APP_ENV.apiBaseUrl && developmentAuthService.isEnabled()) {
      return developmentAuthService.requestPasswordReset(payload.email)
    }
    const { data } = await api.post<{ message: string }>(
      '/auth/forgot-password',
      payload,
      { skipAuth: true },
    )
    return data
  },

  async resetPassword(payload: ResetPasswordRequest) {
    const newPassword = payload.new_password || payload.password || ''
    if (!APP_ENV.apiBaseUrl && developmentAuthService.isEnabled()) {
      return developmentAuthService.resetPasswordWithToken(payload.token, newPassword)
    }
    const { data } = await api.post<{ message: string }>(
      '/auth/reset-password',
      { token: payload.token, new_password: newPassword },
      { skipAuth: true },
    )
    return data
  },

  async changePassword(payload: ChangePasswordRequest): Promise<void> {
    const token = getAccessToken()
    if (developmentAuthService.isAccessToken(token)) {
      developmentAuthService.changePassword(token, payload)
      return
    }
    await api.post('/auth/change-password', payload)
  },

  async registerIndividual(
    payload: IndividualRegisterRequest,
  ): Promise<IndividualRegisterResponse> {
    if (!APP_ENV.apiBaseUrl && developmentAuthService.shouldUseLocalStore()) {
      return developmentAuthService.registerIndividual(payload)
    }
    const { data } = await api.post<{ data?: IndividualRegisterResponse } & Partial<IndividualRegisterResponse>>(
      '/auth/register/individual',
      payload,
      { skipAuth: true },
    )
    return (data.data ?? data) as IndividualRegisterResponse
  },

  async verifyIndividual(payload: IndividualVerifyRequest): Promise<AuthLoginPayload> {
    if (!APP_ENV.apiBaseUrl && developmentAuthService.shouldUseLocalStore()) {
      return normalizeLoginEnvelope(developmentAuthService.verifyIndividual(payload)).data
    }
    const { data } = await api.post('/auth/verify-email', payload, { skipAuth: true })
    return normalizeLoginEnvelope(data).data
  },

  async resendIndividualVerification(
    email: string,
  ): Promise<{ email: string; expires_in_seconds: number; preview_otp?: string }> {
    if (!APP_ENV.apiBaseUrl && developmentAuthService.shouldUseLocalStore()) {
      return developmentAuthService.resendIndividualVerification(email)
    }
    const { data } = await api.post<{
      data?: { email: string; expires_in_seconds: number }
      email?: string
      expires_in_seconds?: number
    }>('/auth/resend-verification', { email }, { skipAuth: true })
    return {
      email: data.data?.email ?? data.email ?? email,
      expires_in_seconds: data.data?.expires_in_seconds ?? data.expires_in_seconds ?? 600,
    }
  },

  async updateProfile(payload: IndividualProfileUpdateRequest): Promise<AuthUser> {
    const token = getAccessToken()
    if (developmentAuthService.shouldUseLocalStore(token)) {
      return developmentAuthService.updateIndividualProfile(token, payload)
    }
    const { data } = await api.patch<{ data?: { user?: AuthUser } & Partial<AuthUser> } & Partial<AuthUser>>(
      '/auth/me/profile',
      payload,
    )
    return (data.data?.user ?? data.data ?? data) as AuthUser
  },
}
