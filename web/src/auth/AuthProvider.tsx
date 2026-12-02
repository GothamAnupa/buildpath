import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useState, type ReactNode } from 'react'

import { useServices } from '../app/services-context'
import { AuthContext, type AuthState } from './auth-context'
import type { AuthUser } from './types'

export function AuthProvider({ children }: { children: ReactNode }) {
  const { auth } = useServices()
  const queryClient = useQueryClient()
  const [state, setState] = useState<AuthState>({ status: 'loading', user: null })

  useEffect(() => {
    let active = true
    const apply = (user: AuthUser | null) => {
      if (!active) return
      setState(user ? { status: 'signedIn', user } : { status: 'signedOut', user: null })
    }

    const unsubscribe = auth.onChange((user) => {
      apply(user)
      if (!user) queryClient.clear() // never keep one user's data around for the next
    })
    auth
      .getSession()
      .then(apply)
      .catch(() => apply(null))

    return () => {
      active = false
      unsubscribe()
    }
  }, [auth, queryClient])

  return <AuthContext.Provider value={state}>{children}</AuthContext.Provider>
}
