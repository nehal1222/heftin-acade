export type RightCode = string

export interface AuthOrganization {
  id: string
  name: string
  display_name: string
  slug?: string
  status?: string
}

export interface AuthRole {
  id: string
  name: string
  display_name: string
  description?: string | null
  audience?: string | null
}

export interface AuthScope {
  type: 'department' | 'batch' | string
  id: string
  name?: string
}

export interface AuthSubject {
  code: string
  display_name: string
  as: 'staff' | 'student' | string
}

export interface AuthAccess {
  heftin_admin: boolean
  org_admin: boolean
  student: boolean
  user: boolean
}

export interface AuthRightItem {
  code: RightCode
  display_name?: string
}

export interface AuthRightGroup {
  module?: {
    code?: string
    display_name?: string
    kind?: string
  }
  level?: {
    code?: string
    display_name?: string
  } | null
  custom_module?: {
    id?: string
    display_name?: string
  } | null
  rights: AuthRightItem[]
}

export interface LearnerProfile {
  target_exam: string
  target_year: string
  preferred_subjects: string[]
  study_hours_per_week: number
  city: string
  bio?: string
  email_verified?: boolean
  email_verified_at?: string | null
  profile_completed?: boolean
}

export interface AuthUser {
  id: string
  employee_id?: string | null
  display_name?: string
  full_name: string
  email: string
  email_verified_at?: string | null
  mobile: string | null
  status: string
  must_change_password: boolean
  password_change_due_at: string | null
  organization: AuthOrganization | null
  /** @deprecated Use organization. Kept only for legacy response compatibility. */
  current_organization?: AuthOrganization | null
  role: AuthRole | null
  /** @deprecated The singular role is authoritative. */
  roles?: string[]
  scopes: AuthScope[]
  subjects: AuthSubject[]
  access: AuthAccess
  rights: RightCode[]
  profile?: LearnerProfile | null
}

export interface AuthTokenResponse {
  access_token: string
  refresh_token: string
  token_type: string
  expires_in: number
}

export type TokenPair = AuthTokenResponse
export type RefreshResponse = AuthTokenResponse

export interface AuthSessionData {
  user: AuthUser
  role: AuthRole | null
  scopes: AuthScope[]
  subjects: AuthSubject[]
  access: AuthAccess
  rights: AuthRightGroup[]
}

export type AuthSessionPayload = AuthSessionData

export interface AuthLoginPayload extends AuthSessionData {
  token: AuthTokenResponse
}

export interface AuthEnvelope<T> {
  success: boolean
  message: string
  data: T
}

export type AuthMeResponse = AuthEnvelope<AuthSessionData>

export interface LoginRequest {
  login: string
  password: string
}

export type LoginCredentials = LoginRequest

export interface MfaLoginChallengeData {
  mfa_required: true
  mfa_challenge: string | null
  mfa_enrolment_required: boolean
  enrolment_token: string | null
  message?: string
}

export interface MfaSetupResponse {
  otpauth_uri: string
  secret: string
  qr_svg_data_uri: string
}

export interface MfaVerifyRequest {
  mfa_challenge: string
  code: string
}

export interface MfaEnableRequest {
  code: string
}

export interface MfaEnableResponse {
  recovery_codes: string[]
  session?: AuthLoginPayload | null
}

export type LoginAttemptResult =
  | { status: 'authenticated'; session: AuthLoginPayload }
  | { status: 'mfa_required'; mfa: MfaLoginChallengeData }

export type AuthContextLoginResult =
  | { status: 'authenticated'; user: AuthUser }
  | { status: 'mfa_required'; mfa: MfaLoginChallengeData }

export interface ForgotPasswordRequest {
  email: string
}

export interface LogoutRequest {
  refresh_token: string
}

export interface RefreshRequest {
  refresh_token: string
}

export interface ResetPasswordRequest {
  token: string
  new_password: string
  password?: string
  password_confirmation?: string
}

export interface ChangePasswordRequest {
  current_password: string
  new_password: string
}

export interface IndividualRegisterRequest {
  full_name: string
  email: string
  mobile?: string
  password: string
  accepted_terms: boolean
}

export interface IndividualRegisterResponse {
  user_id: string
  email: string
  verification_required: boolean
  expires_in_seconds: number
  preview_otp?: string
}

export interface IndividualVerifyRequest {
  email: string
  code: string
}

export interface IndividualProfileUpdateRequest {
  full_name?: string
  mobile?: string | null
  target_exam?: string
  target_year?: string
  preferred_subjects?: string[]
  study_hours_per_week?: number
  city?: string
  bio?: string
}
