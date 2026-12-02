import { useState, type FormEvent } from 'react'

import { useServices } from '../../app/services-context'
import { AuthFailure } from '../../auth/types'
import { Button, Card, ErrorText, TextField } from '../../components/ui'
import { validateEmail, validatePassword } from './validators'

type Mode = 'signIn' | 'signUp'

export function LoginPage() {
  const { auth } = useServices()
  const [mode, setMode] = useState<Mode>('signIn')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({})
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)

  const isSignUp = mode === 'signUp'

  async function run(action: () => Promise<void>) {
    setBusy(true)
    setFailure(null)
    setInfo(null)
    try {
      await action()
    } catch (err) {
      setFailure(
        err instanceof AuthFailure ? err.message : 'Something went wrong. Check your connection and try again.',
      )
    } finally {
      setBusy(false)
    }
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    const next = {
      email: validateEmail(email) ?? undefined,
      password: validatePassword(password, isSignUp) ?? undefined,
    }
    setErrors(next)
    if (next.email || next.password) return

    await run(async () => {
      if (isSignUp) {
        const result = await auth.signUp(email, password)
        if (result === 'confirmationRequired') {
          setInfo('Check your email to confirm your account, then sign in.')
          setMode('signIn')
          setPassword('')
        }
      } else {
        await auth.signIn(email, password)
      }
    })
  }

  function switchMode() {
    setMode(isSignUp ? 'signIn' : 'signUp')
    setErrors({})
    setFailure(null)
    setInfo(null)
  }

  return (
    <main className="grid min-h-screen place-items-center px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <h1 className="text-4xl font-bold tracking-tight">BuildPath</h1>
          <p className="mt-2 text-slate-600 dark:text-slate-300">
            {isSignUp ? 'Create your account' : 'Welcome back'}
          </p>
        </div>

        <Card>
          <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
            <TextField
              id="email"
              label="Email"
              type="email"
              autoComplete="email"
              inputMode="email"
              value={email}
              onChange={setEmail}
              error={errors.email}
            />
            <TextField
              id="password"
              label="Password"
              type="password"
              autoComplete={isSignUp ? 'new-password' : 'current-password'}
              value={password}
              onChange={setPassword}
              error={errors.password}
              hint={isSignUp ? 'At least 8 characters' : undefined}
            />

            {failure && <ErrorText>{failure}</ErrorText>}
            {info && (
              <p role="status" className="text-sm text-emerald-700 dark:text-emerald-400">
                {info}
              </p>
            )}

            <Button type="submit" busy={busy}>
              {isSignUp ? 'Sign up' : 'Sign in'}
            </Button>
          </form>

          <div className="my-5 flex items-center gap-3 text-xs uppercase tracking-wide text-slate-400">
            <span className="h-px flex-1 bg-slate-200 dark:bg-slate-700" />
            or
            <span className="h-px flex-1 bg-slate-200 dark:bg-slate-700" />
          </div>

          <Button
            type="button"
            variant="secondary"
            className="w-full"
            disabled={busy}
            onClick={() => void run(() => auth.signInWithGoogle())}
          >
            Continue with Google
          </Button>
        </Card>

        <p className="mt-6 text-center text-sm">
          <button
            type="button"
            onClick={switchMode}
            disabled={busy}
            className="min-h-11 px-3 font-medium text-indigo-700 underline-offset-4 hover:underline disabled:opacity-60 dark:text-indigo-300"
          >
            {isSignUp ? 'Have an account? Sign in' : 'New here? Create an account'}
          </button>
        </p>
      </div>
    </main>
  )
}
