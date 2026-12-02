import { describe, expect, it } from 'vitest'

import { doneProfile, freshProfile, TEST_USER } from '../test/fakes'
import { decideRoute, ROUTES, type RouteInput } from './redirect'

const base: RouteInput = {
  pathname: '/',
  authLoading: false,
  user: TEST_USER,
  profileLoading: false,
  profileError: false,
  profile: doneProfile(),
}
const decide = (over: Partial<RouteInput>) => decideRoute({ ...base, ...over })

describe('decideRoute', () => {
  it('waits while the session is being restored', () => {
    expect(decide({ authLoading: true, user: null, pathname: '/' })).toEqual({ kind: 'wait' })
  })

  describe('signed out', () => {
    const out = { user: null, profile: undefined }
    it.each(['/', '/onboarding', '/anything'])('sends %s to login', (pathname) => {
      expect(decide({ ...out, pathname })).toEqual({ kind: 'redirect', to: ROUTES.login })
    })
    it('stays on login', () => {
      expect(decide({ ...out, pathname: ROUTES.login })).toEqual({ kind: 'stay' })
    })
    it('lets the callback page show link errors', () => {
      expect(decide({ ...out, pathname: ROUTES.callback })).toEqual({ kind: 'stay' })
    })
  })

  describe('signed in', () => {
    it('waits for the profile', () => {
      expect(decide({ profileLoading: true, profile: undefined })).toEqual({ kind: 'wait' })
      expect(decide({ profile: undefined })).toEqual({ kind: 'wait' })
    })

    it('reports a failed profile load instead of guessing', () => {
      expect(decide({ profileError: true, profile: undefined })).toEqual({ kind: 'error' })
    })

    it('forces onboarding until it is complete', () => {
      const profile = freshProfile()
      expect(decide({ profile, pathname: '/' })).toEqual({ kind: 'redirect', to: ROUTES.onboarding })
      expect(decide({ profile, pathname: ROUTES.login })).toEqual({ kind: 'redirect', to: ROUTES.onboarding })
      expect(decide({ profile, pathname: ROUTES.callback })).toEqual({ kind: 'redirect', to: ROUTES.onboarding })
      expect(decide({ profile, pathname: ROUTES.onboarding })).toEqual({ kind: 'stay' })
    })

    it('keeps onboarded users out of the auth and onboarding pages', () => {
      for (const pathname of [ROUTES.login, ROUTES.callback, ROUTES.onboarding]) {
        expect(decide({ pathname })).toEqual({ kind: 'redirect', to: ROUTES.home })
      }
      expect(decide({ pathname: '/' })).toEqual({ kind: 'stay' })
    })
  })
})
