import { screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { doneProfile, TEST_USER } from './test/fakes'
import { renderApp } from './test/render'

vi.mock('./lib/timezone', () => ({ getBrowserTimezone: () => 'Asia/Kolkata' }))

const at = () => screen.getByTestId('location').textContent

describe('routing and access', () => {
  it('sends a signed-out visitor to the login page', async () => {
    renderApp({ path: '/' })
    expect(await screen.findByText('Welcome back')).toBeInTheDocument()
    expect(at()).toBe('/login')
  })

  it('protects every private route, including unknown ones', async () => {
    renderApp({ path: '/onboarding' })
    expect(await screen.findByText('Welcome back')).toBeInTheDocument()
  })

  it('sends a new signed-in user to onboarding', async () => {
    renderApp({ path: '/', user: TEST_USER })
    expect(await screen.findByRole('heading', { name: 'Set up BuildPath' })).toBeInTheDocument()
    expect(at()).toBe('/onboarding')
  })

  it('lands an onboarded user on home, calling the API with their token', async () => {
    const { server } = renderApp({ path: '/', user: TEST_USER, profile: doneProfile() })
    expect(await screen.findByRole('heading', { name: 'Welcome, Asha' })).toBeInTheDocument()
    expect(await screen.findByText('ok')).toBeInTheDocument() // server status
    expect(server.requests.find((r) => r.path === '/me')?.authorization).toBe(`Bearer token-for-${TEST_USER.id}`)
    expect(screen.getByText('Mon, Tue, Wed, Thu, Fri')).toBeInTheDocument()
    expect(screen.getByText('7:00 PM')).toBeInTheDocument()
  })

  it.each(['/login', '/onboarding', '/auth/callback', '/nope'])(
    'keeps an onboarded user off %s',
    async (path) => {
      renderApp({ path, user: TEST_USER, profile: doneProfile() })
      expect(await screen.findByRole('heading', { name: 'Welcome, Asha' })).toBeInTheDocument()
      expect(at()).toBe('/')
    },
  )

  it('treats a failed session restore as signed out', async () => {
    renderApp({
      path: '/',
      user: TEST_USER,
      profile: doneProfile(),
      configure: ({ auth }) => {
        auth.sessionError = true
      },
    })
    expect(await screen.findByText('Welcome back')).toBeInTheDocument()
  })

  it('explains a failed email or OAuth link on the callback page', async () => {
    renderApp({ path: '/auth/callback?error=access_denied&error_description=Link+has+expired' })
    expect(await screen.findByRole('heading', { name: "We couldn't sign you in" })).toBeInTheDocument()
    expect(screen.getByText('Link has expired')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Back to sign in' })).toHaveAttribute('href', '/login')
    expect(at()).toBe('/auth/callback')
  })
})

describe('sign-in to home journey', () => {
  it('signs in, completes onboarding and reaches home', async () => {
    const { user, server } = renderApp({ path: '/login' })

    await user.type(await screen.findByLabelText('Email'), 'asha@example.com')
    await user.type(screen.getByLabelText('Password'), 'password1')
    await user.click(screen.getByRole('button', { name: 'Sign in' }))

    expect(await screen.findByRole('heading', { name: 'Set up BuildPath' })).toBeInTheDocument()
    await user.type(screen.getByLabelText('What should we call you?'), 'Asha')
    await user.click(screen.getByRole('radio', { name: /intermediate/i }))
    await user.click(screen.getByRole('button', { name: 'Finish setup' }))

    expect(await screen.findByRole('heading', { name: 'Welcome, Asha' })).toBeInTheDocument()
    expect(at()).toBe('/')
    expect(server.profile).toMatchObject({
      display_name: 'Asha',
      skill_level: 'intermediate',
      timezone: 'Asia/Kolkata',
      onboarding_completed: true,
    })
  })

  it('keeps the user on login after wrong credentials', async () => {
    const { user } = renderApp({ path: '/login' })
    await user.type(await screen.findByLabelText('Email'), 'asha@example.com')
    await user.type(screen.getByLabelText('Password'), 'wrong-password')
    await user.click(screen.getByRole('button', { name: 'Sign in' }))
    expect(await screen.findByText('Invalid login credentials')).toBeInTheDocument()
    expect(at()).toBe('/login')
  })

  it('signs out back to the login page', async () => {
    const { user, auth } = renderApp({ path: '/', user: TEST_USER, profile: doneProfile() })
    await user.click(await screen.findByRole('button', { name: 'Sign out' }))
    expect(await screen.findByText('Welcome back')).toBeInTheDocument()
    expect(auth.calls).toEqual(['signOut'])
    expect(at()).toBe('/login')
  })

  it('reports a sign-out failure without leaving the page', async () => {
    const { user, auth } = renderApp({ path: '/', user: TEST_USER, profile: doneProfile() })
    await screen.findByRole('heading', { name: 'Welcome, Asha' })
    auth.signOut = async () => {
      throw new Error('network')
    }
    await user.click(screen.getByRole('button', { name: 'Sign out' }))
    expect(await screen.findByText('Could not sign out. Please try again.')).toBeInTheDocument()
    expect(at()).toBe('/')
  })
})

describe('failure handling', () => {
  it('shows a retry screen on a server error and recovers once the server is back', async () => {
    const { user, server } = renderApp({
      path: '/',
      user: TEST_USER,
      profile: doneProfile(),
      configure: ({ server }) => {
        server.meStatus = 500
      },
    })
    expect(await screen.findByRole('heading', { name: "We couldn't load your profile" })).toBeInTheDocument()
    expect(screen.getByText('Server error')).toBeInTheDocument()
    // never guesses: a user whose profile is unknown is not shown onboarding or home
    expect(screen.queryByRole('heading', { name: 'Set up BuildPath' })).not.toBeInTheDocument()

    server.meStatus = 200
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByRole('heading', { name: 'Welcome, Asha' })).toBeInTheDocument()
  })

  it('tells the user when the API cannot be reached at all', async () => {
    renderApp({
      path: '/',
      user: TEST_USER,
      configure: ({ server }) => {
        server.networkDown = true
      },
    })
    expect(await screen.findByText(/Cannot reach the server/)).toBeInTheDocument()
  })

  it('lets a user with a broken profile load sign out', async () => {
    const { user, auth } = renderApp({
      path: '/',
      user: TEST_USER,
      configure: ({ server }) => {
        server.meStatus = 500
      },
    })
    await user.click(await screen.findByRole('button', { name: 'Sign out' }))
    expect(await screen.findByText('Welcome back')).toBeInTheDocument()
    expect(auth.calls).toEqual(['signOut'])
  })

  it('never shows one account the previous account\'s profile', async () => {
    const { user, auth, server } = renderApp({ path: '/', user: TEST_USER, profile: doneProfile() })
    await screen.findByRole('heading', { name: 'Welcome, Asha' })
    await user.click(screen.getByRole('button', { name: 'Sign out' }))
    await screen.findByText('Welcome back')

    // a different person signs in on the same browser; the API says they are brand new
    server.profile = { ...doneProfile('user-2'), display_name: null, onboarding_completed: false }
    await user.type(screen.getByLabelText('Email'), 'ben@example.com')
    await user.type(screen.getByLabelText('Password'), 'password1')
    auth.signIn = async (email: string) => {
      auth.user = { id: 'user-2', email }
      ;(auth as unknown as { emit: (u: unknown) => void }).emit(auth.user)
    }
    await user.click(screen.getByRole('button', { name: 'Sign in' }))
    await waitFor(() => expect(at()).toBe('/onboarding'))
    expect(screen.queryByText('Welcome, Asha')).not.toBeInTheDocument()
  })
})
