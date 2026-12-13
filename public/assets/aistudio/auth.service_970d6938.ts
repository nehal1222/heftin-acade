import api from '@/lib/axios'
import {
  buildLogoutPayload,
  normalizeAuthSessionData,
  normalizeAuthTokenResponse,
  normalizeLoginEnvelope,
} from '@/lib/auth-envelope'
import { clearAuthStorage, getAccessToken, getRefreshToken } from '@/lib/storage'
import { developmentAuthService } from '@/services/development-auth.service'
import type {
  AuthLoginPayload,
  AuthSessionData,
  AuthTokenResponse,
  ChangePasswordRequest,
  ForgotPasswordRequest,
  LoginRequest,
  RefreshRequest,
  ResetPasswordRequest,
} from '@/types/auth'

type GetMeOptions = {
  skipAuthRefresh?: boolean
}

export const authService = {
  async login(payload: LoginRequest): Promise<AuthLoginPayload> {
    const developmentResponse = developmentAuthService.login(payload)
    if (developmentResponse) {
      return normalizeLoginEnvelope(developmentResponse).data
    }
    if (developmentAuthService.isEnabled()) {
      throw new Error('The test email or password is incorrect.')
    }

    const { data } = await api.post('/auth/login', payload, { skipAuth: true })
    return normalizeLoginEnvelope(data).data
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
      if (!isDevelopmentSession && refreshToken) {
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

  async forgotPassword(payload: ForgotPasswordRequest) {
    if (developmentAuthService.isEnabled()) {
      return { message: 'If an account exists for this email, a reset link is on its way.' }
    }
    const { data } = await api.post<{ message: string }>(
      '/auth/forgot-password',
      payload,
      { skipAuth: true },
    )
    return data
  },

  async resetPassword(payload: ResetPasswordRequest) {
    if (developmentAuthService.isEnabled()) {
      return { message: 'Password updated successfully.' }
    }
    const newPassword = payload.new_password || payload.password || ''
    const { data } = await api.post<{ message: string }>(
      '/auth/reset-password',
      { token: payload.token, new_password: newPassword },
      { skipAuth: true },
    )
    return data
  },

  async changePassword(payload: ChangePasswordRequest): Promise<void> {
    if (developmentAuthService.isAccessToken(getAccessToken())) {
      return
    }
    await api.post('/auth/change-password', payload)
  },
}