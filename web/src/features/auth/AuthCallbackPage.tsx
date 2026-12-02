import { Link, useLocation } from 'react-router'

import { Card, FullPageMessage } from '../../components/ui'
import { readCallbackError } from './callback-error'

/**
 * Landing page for OAuth and email-confirmation links. By the time this renders the session
 * has already been processed: a signed-in user is redirected by <Gate/>, so reaching this page
 * signed out means the link failed or expired.
 */
export function AuthCallbackPage() {
  const { search, hash } = useLocation()
  const error = readCallbackError(search, hash)

  return (
    <FullPageMessage>
      <Card className="max-w-md">
        <h1 className="text-lg font-semibold">We couldn't sign you in</h1>
        <p role="alert" className="mt-2 text-slate-600 dark:text-slate-300">
          {error ?? 'This sign-in link is invalid or has expired.'}
        </p>
        <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
          Email links only work in the browser where you signed up. If you confirmed your account
          elsewhere, just sign in with your password.
        </p>
        <Link
          to="/login"
          className="mt-5 inline-flex min-h-11 items-center justify-center rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
        >
          Back to sign in
        </Link>
      </Card>
    </FullPageMessage>
  )
}
