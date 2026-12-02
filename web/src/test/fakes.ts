import { AuthFailure, type AuthService, type AuthUser, type SignUpResult } from '../auth/types'
import type { Profile, ProfilePatch } from '../features/profile/types'

export const TEST_USER: AuthUser = { id: 'user-1', email: 'asha@example.com' }

export const freshProfile = (id = TEST_USER.id): Profile => ({
  id,
  display_name: null,
  skill_level: null,
  timezone: 'UTC',
  reminder_time: null,
  quiet_hours_start: null,
  quiet_hours_end: null,
  hours_per_day: null,
  working_days: null,
  notif_enabled: true,
  onboarding_completed: false,
})

export const doneProfile = (id = TEST_USER.id): Profile => ({
  ...freshProfile(id),
  display_name: 'Asha',
  skill_level: 'beginner',
  hours_per_day: 2,
  working_days: [1, 2, 3, 4, 5],
  reminder_time: '19:00:00',
  timezone: 'Asia/Kolkata',
  onboarding_completed: true,
})

/** In-memory identity provider. */
export class FakeAuthService implements AuthService {
  user: AuthUser | null
  calls: string[] = []
  failWith: AuthFailure | null = null
  signUpResult: SignUpResult = 'signedIn'
  sessionError = false
  private listeners = new Set<(u: AuthUser | null) => void>()

  constructor(user: AuthUser | null = null) {
    this.user = user
  }

  private emit(user: AuthUser | null) {
    this.user = user
    this.listeners.forEach((cb) => cb(user))
  }

  async getSession() {
    if (this.sessionError) throw new Error('storage unavailable')
    return this.user
  }

  onChange(cb: (u: AuthUser | null) => void) {
    this.listeners.add(cb)
    return () => {
      this.listeners.delete(cb)
    }
  }

  async getAccessToken() {
    return this.user ? `token-for-${this.user.id}` : null
  }

  async signIn(email: string, password: string) {
    this.calls.push(`signIn:${email}`)
    if (this.failWith) throw this.failWith
    if (password === 'wrong-password') throw new AuthFailure('Invalid login credentials')
    this.emit({ id: TEST_USER.id, email })
  }

  async signUp(email: string, _password: string) {
    this.calls.push(`signUp:${email}`)
    if (this.failWith) throw this.failWith
    if (this.signUpResult === 'signedIn') this.emit({ id: TEST_USER.id, email })
    return this.signUpResult
  }

  async signInWithGoogle() {
    this.calls.push('google')
    if (this.failWith) throw this.failWith
  }

  async signOut() {
    this.calls.push('signOut')
    if (this.failWith) throw this.failWith
    this.emit(null)
  }
}

export interface RecordedRequest {
  method: string
  path: string
  authorization: string | null
  body: unknown
}

/** A fake of the BuildPath API (`/health`, `/me`) that honours the same rules as the backend. */
export class FakeApiServer {
  profile: Profile
  requests: RecordedRequest[] = []
  meStatus = 200 // set to 500 / network to simulate failures
  networkDown = false
  patchError: { status: number; body: unknown } | null = null

  constructor(profile: Profile = freshProfile()) {
    this.profile = profile
  }

  private json(status: number, body: unknown) {
    return new Response(JSON.stringify(body), {
      status,
      headers: { 'Content-Type': 'application/json' },
    })
  }

  fetch = async (input: string, init: RequestInit = {}): Promise<Response> => {
    if (this.networkDown) throw new TypeError('Failed to fetch')
    const url = new URL(input)
    const path = url.pathname.replace(/^\/api\/v1/, '')
    const method = init.method ?? 'GET'
    const headers = new Headers(init.headers)
    const body = typeof init.body === 'string' ? (JSON.parse(init.body) as unknown) : undefined
    this.requests.push({ method, path, authorization: headers.get('Authorization'), body })

    if (path === '/health') return this.json(200, { status: 'ok', service: 'BuildPath API' })

    if (path === '/me') {
      if (!headers.get('Authorization')) {
        return this.json(401, { code: 'http_401', message: 'Missing bearer token', details: {} })
      }
      if (this.meStatus !== 200) {
        return this.json(this.meStatus, { code: `http_${this.meStatus}`, message: 'Server error', details: {} })
      }
      if (method === 'GET') return this.json(200, this.profile)
      if (method === 'PATCH') {
        if (this.patchError) return this.json(this.patchError.status, this.patchError.body)
        const merged = { ...this.profile, ...(body as ProfilePatch) }
        if (merged.onboarding_completed) {
          const missing = (['display_name', 'skill_level', 'hours_per_day', 'working_days'] as const).filter(
            (f) => merged[f] === null || (Array.isArray(merged[f]) && merged[f].length === 0),
          )
          if (missing.length) {
            return this.json(422, {
              code: 'http_422',
              message: `Cannot complete onboarding; missing: ${missing.join(', ')}`,
              details: {},
            })
          }
        }
        this.profile = merged
        return this.json(200, this.profile)
      }
    }
    return this.json(404, { code: 'http_404', message: 'Not Found', details: {} })
  }
}
