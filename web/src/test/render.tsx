import { render } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'

import { AppProviders, AppRoutes } from '../App'
import { ApiClient } from '../lib/api'
import { createQueryClient } from '../lib/query-client'
import { LocationProbe } from './LocationProbe'
import { FakeApiServer, FakeAuthService, TEST_USER, freshProfile } from './fakes'
import type { AuthUser } from '../auth/types'
import type { Profile } from '../features/profile/types'

export interface RenderOptions {
  path?: string
  user?: AuthUser | null
  profile?: Profile
  /** Adjust the fakes (e.g. make the server fail) before the first render. */
  configure?: (fakes: { auth: FakeAuthService; server: FakeApiServer }) => void
}

/** Renders the real app (router + providers + gate + pages) against in-memory fakes. */
export function renderApp({ path = '/', user = null, profile, configure }: RenderOptions = {}) {
  const auth = new FakeAuthService(user)
  const server = new FakeApiServer(profile ?? freshProfile(user?.id ?? TEST_USER.id))
  configure?.({ auth, server })
  const api = new ApiClient('http://api.test/api/v1', () => auth.getAccessToken(), server.fetch)
  const queryClient = createQueryClient({ retry: false })

  const utils = render(
    <MemoryRouter initialEntries={[path]}>
      <AppProviders services={{ auth, api }} queryClient={queryClient}>
        <AppRoutes />
        <LocationProbe />
      </AppProviders>
    </MemoryRouter>,
  )
  return { ...utils, auth, server, user: userEvent.setup() }
}
