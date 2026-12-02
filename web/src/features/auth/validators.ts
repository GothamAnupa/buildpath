const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

export function validateEmail(value: string): string | null {
  const v = value.trim()
  if (!v) return 'Enter your email'
  if (!EMAIL_RE.test(v)) return 'Enter a valid email address'
  return null
}

export function validatePassword(value: string, signUp = false): string | null {
  if (!value) return 'Enter your password'
  if (signUp && value.length < 8) return 'Use at least 8 characters'
  return null
}
