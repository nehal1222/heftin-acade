import { createContext } from 'react'
import type {
  AuthAccess,
  AuthRightGroup,
  AuthRole,
  AuthScope,
  AuthSubject,
  AuthUser,
  LoginCredentials,
  RightCode,
} from '@/types/auth'

export interface AuthContextValue {
  user: AuthUser | null
  role: AuthRole | null
  scopes: AuthScope[]
  subjects: AuthSubject[]
  access: AuthAccess
  rightGroups: AuthRightGroup[]
  rightsSet: Set<RightCode>
  lockedModules: readonly string[]
  isAuthenticated: boolean
  isLoading: boolean
  isLoadingSession: boolean
  sessionError: string | null
  sessionWarning: string | null
  passwordChangeRequired: boolean
  login: (credentials: LoginCredentials, rememberMe?: boolean) => Promise<AuthUser>
  logout: () => Promise<void>
  refreshSession: () => Promise<void>
  reloadMe: () => Promise<AuthUser | null>
  retrySession: () => Promise<AuthUser | null>
  triggerSessionError: (message?: string | null) => void
  clearSessionError: () => void
  clearPasswordChangeRequired: () => void
  hasRight: (rightCode: RightCode) => boolean
  hasAnyRight: (rightCodes: RightCode[]) => boolean
  hasAllRights: (rightCodes: RightCode[]) => boolean
}

export const AuthContext = createContext<AuthContextValue | undefined>(undefined)
