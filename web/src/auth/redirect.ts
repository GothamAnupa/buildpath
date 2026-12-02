import type { Profile } from '../features/profile/types'
import type { AuthUser } from './types'

export const ROUTES = {
  home: '/',
  login: '/login',
  callback: '/auth/callback',
  onboarding: '/onboarding',
} as const

export interface RouteInput {
  pathname: string
  authLoading: boolean
  user: AuthUser | null
  profileLoading: boolean
  profileError: boolean
  profile: Profile | null | undefined
}

export type RouteDecision =
  | { kind: 'wait' }
  | { kind: 'stay' }
  | { kind: 'error' }
  | { kind: 'redirect'; to: string }

const go = (pathname: string, to: string): RouteDecision =>
  pathname === to ? { kind: 'stay' } : { kind: 'redirect', to }

/** Pure routing rule (unit-tested): what to do for a path given auth + profile state. */
export function decideRoute(i: RouteInput): RouteDecision {
  if (i.authLoading) return { kind: 'wait' }

  if (!i.user) {
    // The callback page stays reachable so it can show OAuth / confirmation errors.
    return i.pathname === ROUTES.callback ? { kind: 'stay' } : go(i.pathname, ROUTES.login)
  }

  if (i.profileError) return { kind: 'error' }
  if (i.profileLoading || !i.profile) return { kind: 'wait' }

  if (!i.profile.onboarding_completed) return go(i.pathname, ROUTES.onboarding)

  const authOnly: string[] = [ROUTES.login, ROUTES.callback, ROUTES.onboarding]
  return authOnly.includes(i.pathname) ? { kind: 'redirect', to: ROUTES.home } : { kind: 'stay' }
}
