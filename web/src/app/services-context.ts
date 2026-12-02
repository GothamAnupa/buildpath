import { createContext, useContext } from 'react'

import type { AuthService } from '../auth/types'
import type { ApiClient } from '../lib/api'

export interface Services {
  auth: AuthService
  api: ApiClient
}

export const ServicesContext = createContext<Services | null>(null)

export function useServices(): Services {
  const ctx = useContext(ServicesContext)
  if (!ctx) throw new Error('useServices must be used inside <ServicesProvider>')
  return ctx
}
