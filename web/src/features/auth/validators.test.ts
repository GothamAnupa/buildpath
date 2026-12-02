import { describe, expect, it } from 'vitest'

import { readCallbackError } from './callback-error'
import { validateEmail, validatePassword } from './validators'

describe('validateEmail', () => {
  it.each(['', '   '])('requires a value (%j)', (v) => {
    expect(validateEmail(v)).toBe('Enter your email')
  })
  it.each(['abc', 'a@b', 'a b@c.co', '@c.co', 'a@.co'])('rejects %s', (v) => {
    expect(validateEmail(v)).toBe('Enter a valid email address')
  })
  it.each(['a@b.co', ' a@b.co ', 'first.last+tag@sub.example.com'])('accepts %s', (v) => {
    expect(validateEmail(v)).toBeNull()
  })
})

describe('validatePassword', () => {
  it('requires a value', () => expect(validatePassword('')).toBe('Enter your password'))
  it('accepts any non-empty password when signing in', () => expect(validatePassword('x')).toBeNull())
  it('requires 8+ characters when signing up', () => {
    expect(validatePassword('short', true)).toBe('Use at least 8 characters')
    expect(validatePassword('12345678', true)).toBeNull()
  })
})

describe('readCallbackError', () => {
  it('reads Supabase errors from the query string', () => {
    expect(readCallbackError('?error=access_denied&error_description=Link+expired', '')).toBe('Link expired')
  })
  it('reads Supabase errors from the hash', () => {
    expect(readCallbackError('', '#error_code=otp_expired&error_description=Email+link+is+invalid')).toBe(
      'Email link is invalid',
    )
  })
  it('falls back to the error code, then null', () => {
    expect(readCallbackError('?error=server_error', '')).toBe('server_error')
    expect(readCallbackError('', '')).toBeNull()
  })
})
