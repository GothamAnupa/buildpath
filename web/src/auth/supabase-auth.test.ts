import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it, vi } from 'vitest'

import { SupabaseAuthService } from './supabase-auth'
import { AuthFailure } from './types'

function setup(settings: { ok?: boolean; body?: unknown; throws?: boolean } = {}) {
  const auth = {
    signInWithPassword: vi.fn().mockResolvedValue({ error: null }),
    signUp: vi.fn().mockResolvedValue({ data: { session: null }, error: null }),
    signInWithOAuth: vi.fn().mockResolvedValue({ error: null }),
    signOut: vi.fn().mockResolvedValue({ error: null }),
    getSession: vi.fn().mockResolvedValue({ data: { session: { access_token: 'jwt', user: { id: 'u1', email: 'a@b.co' } } } }),
    onAuthStateChange: vi.fn(),
  }
  const fetchImpl = vi.fn(async (_input: string, _init?: RequestInit) => {
    if (settings.throws) throw new TypeError('offline')
    return new Response(JSON.stringify(settings.body ?? { external: { google: true } }), {
      status: settings.ok === false ? 500 : 200,
    })
  })
  const service = new SupabaseAuthService({ auth } as unknown as SupabaseClient, {
    supabaseUrl: 'https://proj.supabase.co/',
    anonKey: 'anon',
    callbackUrl: 'http://localhost:5173/auth/callback',
    fetchImpl,
  })
  return { auth, fetchImpl, service }
}

describe('SupabaseAuthService', () => {
  it('maps the session and exposes the access token', async () => {
    const { service } = setup()
    expect(await service.getSession()).toEqual({ id: 'u1', email: 'a@b.co' })
    expect(await service.getAccessToken()).toBe('jwt')
  })

  it('trims the email when signing in and surfaces Supabase errors', async () => {
    const { auth, service } = setup()
    await service.signIn('  a@b.co ', 'pw')
    expect(auth.signInWithPassword).toHaveBeenCalledWith({ email: 'a@b.co', password: 'pw' })

    auth.signInWithPassword.mockResolvedValue({ error: { message: 'Invalid login credentials' } })
    await expect(service.signIn('a@b.co', 'bad')).rejects.toThrow(new AuthFailure('Invalid login credentials'))
  })

  it('tells the UI when email confirmation is required', async () => {
    const { auth, service } = setup()
    expect(await service.signUp('a@b.co', 'password1')).toBe('confirmationRequired')
    expect(auth.signUp.mock.calls[0]![0].options.emailRedirectTo).toBe('http://localhost:5173/auth/callback')

    auth.signUp.mockResolvedValue({ data: { session: { access_token: 'x' } }, error: null })
    expect(await service.signUp('a@b.co', 'password1')).toBe('signedIn')
  })

  it('starts Google OAuth only when the provider is enabled', async () => {
    const { auth, service, fetchImpl } = setup({ body: { external: { google: true } } })
    await service.signInWithGoogle()
    expect(fetchImpl.mock.calls[0]![0]).toBe('https://proj.supabase.co/auth/v1/settings')
    expect(auth.signInWithOAuth).toHaveBeenCalledWith({
      provider: 'google',
      options: { redirectTo: 'http://localhost:5173/auth/callback' },
    })
  })

  it('shows a clear message instead of a raw JSON page when Google is disabled', async () => {
    const { auth, service } = setup({ body: { external: { google: false } } })
    await expect(service.signInWithGoogle()).rejects.toThrow(/not enabled/)
    expect(auth.signInWithOAuth).not.toHaveBeenCalled()
  })

  it.each([
    ['settings endpoint errors', { ok: false }],
    ['settings endpoint unreachable', { throws: true }],
  ])('lets Supabase decide when the %s', async (_name, opts) => {
    const { auth, service } = setup(opts)
    await service.signInWithGoogle()
    expect(auth.signInWithOAuth).toHaveBeenCalled()
  })

  it('wraps sign-out failures', async () => {
    const { auth, service } = setup()
    auth.signOut.mockResolvedValue({ error: { message: 'boom' } })
    await expect(service.signOut()).rejects.toBeInstanceOf(AuthFailure)
  })
})
