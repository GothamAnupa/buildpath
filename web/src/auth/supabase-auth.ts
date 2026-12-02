import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js'

import { AuthFailure, type AuthService, type AuthUser, type SignUpResult } from './types'

type FetchLike = (input: string, init?: RequestInit) => Promise<Response>

const mapUser = (u: User | null | undefined): AuthUser | null =>
  u ? { id: u.id, email: u.email ?? null } : null

export interface SupabaseAuthOptions {
  /** Where Supabase sends users back after OAuth / email confirmation. */
  callbackUrl: string
  supabaseUrl: string
  anonKey: string
  fetchImpl?: FetchLike
}

export class SupabaseAuthService implements AuthService {
  private client: SupabaseClient
  private opts: SupabaseAuthOptions

  constructor(client: SupabaseClient, opts: SupabaseAuthOptions) {
    this.client = client
    this.opts = opts
  }

  async getSession() {
    const { data } = await this.client.auth.getSession()
    return mapUser(data.session?.user)
  }

  onChange(cb: (user: AuthUser | null) => void) {
    const { data } = this.client.auth.onAuthStateChange((_event, session) => {
      cb(mapUser(session?.user))
    })
    return () => data.subscription.unsubscribe()
  }

  async getAccessToken() {
    const { data } = await this.client.auth.getSession()
    return data.session?.access_token ?? null
  }

  async signIn(email: string, password: string) {
    const { error } = await this.client.auth.signInWithPassword({ email: email.trim(), password })
    if (error) throw new AuthFailure(error.message)
  }

  async signUp(email: string, password: string): Promise<SignUpResult> {
    const { data, error } = await this.client.auth.signUp({
      email: email.trim(),
      password,
      options: { emailRedirectTo: this.opts.callbackUrl },
    })
    if (error) throw new AuthFailure(error.message)
    return data.session ? 'signedIn' : 'confirmationRequired'
  }

  /**
   * Supabase answers a disabled provider with a raw JSON page after the browser has already
   * navigated away. Ask the project's public settings first so we can show a real message.
   */
  async isProviderEnabled(provider: string): Promise<boolean> {
    const doFetch: FetchLike = this.opts.fetchImpl ?? ((i, init) => fetch(i, init))
    try {
      const res = await doFetch(`${this.opts.supabaseUrl.replace(/\/+$/, '')}/auth/v1/settings`, {
        headers: { apikey: this.opts.anonKey },
      })
      if (!res.ok) return true // cannot tell: let Supabase decide
      const body = (await res.json()) as { external?: Record<string, boolean> }
      return body.external?.[provider] !== false
    } catch {
      return true
    }
  }

  async signInWithGoogle() {
    if (!(await this.isProviderEnabled('google'))) {
      throw new AuthFailure('Google sign-in is not enabled for this project yet. Use email instead.')
    }
    const { error } = await this.client.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: this.opts.callbackUrl },
    })
    if (error) throw new AuthFailure(error.message)
  }

  async signOut() {
    const { error } = await this.client.auth.signOut()
    if (error) throw new AuthFailure(error.message)
  }
}

export function createSupabaseAuthService(supabaseUrl: string, anonKey: string) {
  const client = createClient(supabaseUrl, anonKey, {
    auth: { flowType: 'pkce', persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
  })
  return new SupabaseAuthService(client, {
    supabaseUrl,
    anonKey,
    callbackUrl: `${window.location.origin}/auth/callback`,
  })
}
