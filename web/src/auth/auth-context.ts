import { createContext, useContext } from 'react'

import type { AuthUser } from './types'

export interface AuthState {
  status: 'loading' | 'signedOut' | 'signedIn'
  user: AuthUser | null
}

export const AuthContext = createContext<AuthState | null>(null)

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>')
  return ctx
}
