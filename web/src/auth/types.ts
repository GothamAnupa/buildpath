export interface AuthUser {
  id: string
  email: string | null
}

export type SignUpResult = 'signedIn' | 'confirmationRequired'

/** User-facing authentication failure (message is safe to display). */
export class AuthFailure extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'AuthFailure'
  }
}

/** Everything the UI needs from the identity provider. Supabase implements it; tests fake it. */
export interface AuthService {
  getSession(): Promise<AuthUser | null>
  onChange(cb: (user: AuthUser | null) => void): () => void
  getAccessToken(): Promise<string | null>
  signIn(email: string, password: string): Promise<void>
  signUp(email: string, password: string): Promise<SignUpResult>
  signInWithGoogle(): Promise<void>
  signOut(): Promise<void>
}
