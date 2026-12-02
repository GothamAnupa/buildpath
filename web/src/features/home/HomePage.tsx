import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'

import { useServices } from '../../app/services-context'
import { Button, Card, ErrorText, Spinner } from '../../components/ui'
import { useProfile } from '../profile/hooks'
import { DAY_LABELS } from '../profile/types'

function formatTime(t: string | null) {
  if (!t) return 'Off'
  const [h = '0', m = '00'] = t.split(':')
  const hour = Number(h)
  return `${hour % 12 || 12}:${m} ${hour < 12 ? 'AM' : 'PM'}`
}

export function HomePage() {
  const { api, auth } = useServices()
  const { data: profile } = useProfile()
  const health = useQuery({ queryKey: ['health'], queryFn: () => api.health() })
  const [signingOut, setSigningOut] = useState(false)
  const [signOutError, setSignOutError] = useState<string | null>(null)

  async function signOut() {
    setSigningOut(true)
    setSignOutError(null)
    try {
      await auth.signOut()
    } catch {
      setSignOutError('Could not sign out. Please try again.')
      setSigningOut(false)
    }
  }

  const days = profile?.working_days?.map((d) => DAY_LABELS[d - 1]).join(', ')

  return (
    <div className="min-h-screen">
      <header className="border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3">
          <span className="text-lg font-bold tracking-tight">BuildPath</span>
          <Button variant="secondary" onClick={() => void signOut()} busy={signingOut}>
            Sign out
          </Button>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-8">
        <h1 className="text-3xl font-bold tracking-tight">
          Welcome{profile?.display_name ? `, ${profile.display_name}` : ''}
        </h1>
        {signOutError && <ErrorText>{signOutError}</ErrorText>}

        <div className="mt-6 grid gap-4 md:grid-cols-2">
          <Card>
            <h2 className="font-semibold">Your plan settings</h2>
            <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
              <dt className="text-slate-500 dark:text-slate-400">Skill level</dt>
              <dd className="capitalize">{profile?.skill_level ?? '-'}</dd>
              <dt className="text-slate-500 dark:text-slate-400">Hours per day</dt>
              <dd>{profile?.hours_per_day ?? '-'}</dd>
              <dt className="text-slate-500 dark:text-slate-400">Working days</dt>
              <dd>{days || '-'}</dd>
              <dt className="text-slate-500 dark:text-slate-400">Reminder</dt>
              <dd>{profile?.notif_enabled ? formatTime(profile.reminder_time) : 'Off'}</dd>
              <dt className="text-slate-500 dark:text-slate-400">Timezone</dt>
              <dd>{profile?.timezone}</dd>
            </dl>
          </Card>

          <Card>
            <h2 className="font-semibold">Your first project</h2>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
              Describe an idea and BuildPath will turn it into a day-by-day plan. Roadmap generation
              arrives in the next phase.
            </p>
            <Button className="mt-4" disabled>
              Start a project (coming soon)
            </Button>
          </Card>
        </div>

        <p className="mt-6 flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400">
          Server status:
          {health.isPending && <Spinner label="Checking server" />}
          {health.isError && <span className="text-red-600 dark:text-red-400">unreachable</span>}
          {health.data && <span className="text-emerald-700 dark:text-emerald-400">{health.data.status}</span>}
        </p>
      </main>
    </div>
  )
}
