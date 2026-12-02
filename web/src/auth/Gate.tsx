import { Navigate, Outlet, useLocation } from 'react-router'

import { useServices } from '../app/services-context'
import { Button, Card, FullPageMessage, Spinner } from '../components/ui'
import { useProfile } from '../features/profile/hooks'
import { describeError } from '../lib/api'
import { useAuth } from './auth-context'
import { decideRoute } from './redirect'

/** Layout route: every page renders through it, so access rules live in one place. */
export function Gate() {
  const { pathname } = useLocation()
  const { auth } = useServices()
  const { status, user } = useAuth()
  const profile = useProfile()

  const decision = decideRoute({
    pathname,
    authLoading: status === 'loading',
    user,
    profileLoading: status === 'signedIn' && profile.isPending,
    profileError: status === 'signedIn' && profile.isError,
    profile: profile.data,
  })

  switch (decision.kind) {
    case 'redirect':
      return <Navigate to={decision.to} replace />
    case 'wait':
      return (
        <FullPageMessage>
          <div className="flex flex-col items-center gap-3 text-slate-600 dark:text-slate-300">
            <Spinner label="Loading your workspace" />
            <p>Loading your workspace…</p>
          </div>
        </FullPageMessage>
      )
    case 'error':
      return (
        <FullPageMessage>
          <Card className="max-w-md">
            <h1 className="text-lg font-semibold">We couldn't load your profile</h1>
            <p role="alert" className="mt-2 text-slate-600 dark:text-slate-300">
              {describeError(profile.error)}
            </p>
            <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:justify-center">
              <Button onClick={() => void profile.refetch()} busy={profile.isFetching}>
                Try again
              </Button>
              <Button variant="secondary" onClick={() => void auth.signOut()}>
                Sign out
              </Button>
            </div>
          </Card>
        </FullPageMessage>
      )
    case 'stay':
      return <Outlet />
  }
}
