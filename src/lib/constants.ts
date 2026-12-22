import { APP_ENV } from './env.ts'

export const APP_NAME = 'Heftin Academy'
export const SIGNUP_URL = APP_ENV.signupUrl

export const STORAGE_KEYS = {
  ACCESS_TOKEN: 'hac_access_token',
  REFRESH_TOKEN: 'hac_refresh_token',
  USER: 'hac_user',
} as const

export const SESSION_KEYS = {
  SESSION_EXPIRED: 'hac_session_expired',
} as const

export const ROUTES = {
  HOME: '/',
  PLANS: '/plans',
  REQUEST_ACCESS: '/request-access',
  SIGNUP: '/signup',
  LOGIN: '/login',
  CONTACT: '/contact',
  FORGOT_PASSWORD: '/forgot-password',
  RESET_PASSWORD: '/reset-password',
  DASHBOARD: '/dashboard',
  WORKSPACE: '/workspace',
  SESSION_ERROR: '/session-error',
  SUPER_ADMIN: '/super-admin',
  CATALOG: '/catalog',
  CHANGE_PASSWORD: '/change-password',
  ORG_ADMIN: '/org-admin',
  EXTRA_ADMIN: '/extra-admin',
  USERS: '/users',
  ROLES: '/roles',
  CUSTOM_MODULES: '/custom-modules',
  PLATFORM: '/platform',
  PLATFORM_ORG_ACCESS: '/platform/orgs/:orgId/access',
  LEADS: '/leads',
  LEAD_DETAIL: '/leads/:leadId',
  DESIGN_SYSTEM: '/design-system',
  NOT_FOUND: '*',
  DEPARTMENTS: '/departments',
  BATCHES: '/batches',
} as const
