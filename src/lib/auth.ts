import type { Org } from '@/types'

const AUTH_STORAGE_KEY = 'conversation_validator_auth'
const SELECTED_ORG_KEY = 'conversation_validator_selected_org'

export interface AuthUser {
  email: string
  name: string
  token?: string  // Auth token from backend
  aomUuid?: string  // AccountOrgMapping UUID
}

export function getAuthUser(): AuthUser | null {
  const stored = localStorage.getItem(AUTH_STORAGE_KEY)
  if (!stored) return null
  try {
    return JSON.parse(stored) as AuthUser
  } catch {
    return null
  }
}

export function setAuthUser(user: AuthUser): void {
  localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(user))
  // Also store token and AOM UUID separately for API calls
  if (user.token) {
    localStorage.setItem('auth_token', user.token)
  }
  if (user.aomUuid) {
    localStorage.setItem('aom_uuid', user.aomUuid)
    localStorage.setItem('org_uuid', user.aomUuid) // For backward compatibility
  }
}

export function clearAuth(): void {
  localStorage.removeItem(AUTH_STORAGE_KEY)
  localStorage.removeItem(SELECTED_ORG_KEY)
  localStorage.removeItem('auth_token')
  localStorage.removeItem('aom_uuid')
  localStorage.removeItem('org_uuid')
}

export function getSelectedOrg(): Org | null {
  const stored = localStorage.getItem(SELECTED_ORG_KEY)
  if (!stored) return null
  try {
    return JSON.parse(stored) as Org
  } catch {
    return null
  }
}

export function setSelectedOrg(org: Org): void {
  localStorage.setItem(SELECTED_ORG_KEY, JSON.stringify(org))
}

