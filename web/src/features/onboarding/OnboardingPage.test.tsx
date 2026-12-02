import { screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { TEST_USER } from '../../test/fakes'
import { renderApp } from '../../test/render'

vi.mock('../../lib/timezone', () => ({ getBrowserTimezone: () => 'Asia/Kolkata' }))

const open = () => renderApp({ path: '/onboarding', user: TEST_USER })
type Ctx = ReturnType<typeof open>

const patches = (c: Ctx) => c.server.requests.filter((r) => r.method === 'PATCH')

async function fillValid(c: Ctx) {
  await c.user.type(await screen.findByLabelText('What should we call you?'), 'Asha')
  await c.user.click(screen.getByRole('radio', { name: /beginner/i }))
}

describe('OnboardingPage', () => {
  it('requires a name and skill level, focuses the first problem and sends nothing', async () => {
    const c = open()
    await c.user.click(await screen.findByRole('button', { name: 'Finish setup' }))
    expect(screen.getByText('Enter a name')).toBeInTheDocument()
    expect(screen.getByText('Choose a skill level')).toBeInTheDocument()
    expect(screen.getByLabelText('What should we call you?')).toHaveFocus()
    expect(patches(c)).toHaveLength(0)
  })

  it('rejects out-of-range hours', async () => {
    const c = open()
    await fillValid(c)
    const hours = screen.getByLabelText('Hours you can work per day')
    await c.user.clear(hours)
    await c.user.type(hours, '20')
    await c.user.click(screen.getByRole('button', { name: 'Finish setup' }))
    expect(screen.getByText('Choose between 0.5 and 16 hours')).toBeInTheDocument()
    expect(patches(c)).toHaveLength(0)
  })

  it('toggles working days and requires at least one', async () => {
    const c = open()
    await fillValid(c)
    const mon = await screen.findByRole('button', { name: 'Mon' })
    expect(mon).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: 'Sat' })).toHaveAttribute('aria-pressed', 'false')

    for (const day of ['Mon', 'Tue', 'Wed', 'Thu', 'Fri']) {
      await c.user.click(screen.getByRole('button', { name: day }))
    }
    await c.user.click(screen.getByRole('button', { name: 'Finish setup' }))
    expect(screen.getByText('Pick at least one working day')).toBeInTheDocument()
    expect(patches(c)).toHaveLength(0)
  })

  it('shows the browser timezone next to the reminder time', async () => {
    open()
    expect(await screen.findByText('Uses your timezone: Asia/Kolkata')).toBeInTheDocument()
  })

  it('submits exactly the payload the API expects', async () => {
    const c = open()
    await fillValid(c)
    await c.user.click(screen.getByRole('button', { name: 'Sat' }))
    await c.user.click(screen.getByRole('button', { name: 'Finish setup' }))

    await waitFor(() => expect(patches(c)).toHaveLength(1))
    expect(patches(c)[0]).toMatchObject({
      path: '/me',
      authorization: `Bearer token-for-${TEST_USER.id}`,
      body: {
        display_name: 'Asha',
        skill_level: 'beginner',
        hours_per_day: 2,
        working_days: [1, 2, 3, 4, 5, 6],
        timezone: 'Asia/Kolkata',
        reminder_time: '19:00:00',
        notif_enabled: true,
        onboarding_completed: true,
      },
    })
  })

  it('drops the reminder time when reminders are switched off', async () => {
    const c = open()
    await fillValid(c)
    await c.user.click(screen.getByRole('switch', { name: 'Daily reminders' }))
    expect(screen.queryByLabelText('Reminder time')).not.toBeInTheDocument()
    await c.user.click(screen.getByRole('button', { name: 'Finish setup' }))
    await waitFor(() => expect(patches(c)).toHaveLength(1))
    expect(patches(c)[0]!.body).toMatchObject({ notif_enabled: false, reminder_time: null })
  })

  it('shows the server message when saving fails, and lets the user retry', async () => {
    const c = open()
    c.server.patchError = {
      status: 422,
      body: { code: 'http_422', message: 'Cannot complete onboarding; missing: hours_per_day', details: {} },
    }
    await fillValid(c)
    await c.user.click(screen.getByRole('button', { name: 'Finish setup' }))
    expect(await screen.findByText(/Cannot complete onboarding/)).toBeInTheDocument()
    expect(screen.getByTestId('location')).toHaveTextContent('/onboarding')

    c.server.patchError = null
    await c.user.click(screen.getByRole('button', { name: 'Finish setup' }))
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/'))
    expect(screen.getByTestId('location').textContent).toBe('/')
  })
})
