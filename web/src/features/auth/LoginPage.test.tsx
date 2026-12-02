import { screen, waitFor } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { AuthFailure } from '../../auth/types'
import { renderApp } from '../../test/render'

const open = () => renderApp({ path: '/login' })

async function fill(t: ReturnType<typeof renderApp>['user'], email: string, password: string) {
  if (email) await t.type(screen.getByLabelText('Email'), email)
  if (password) await t.type(screen.getByLabelText('Password'), password)
}

describe('LoginPage', () => {
  it('shows required-field errors and does not call the provider', async () => {
    const { user, auth } = open()
    await user.click(await screen.findByRole('button', { name: 'Sign in' }))
    expect(screen.getByText('Enter your email')).toBeInTheDocument()
    expect(screen.getByText('Enter your password')).toBeInTheDocument()
    expect(auth.calls).toEqual([])
  })

  it('rejects a malformed email and marks the field invalid for assistive tech', async () => {
    const { user, auth } = open()
    await screen.findByRole('button', { name: 'Sign in' })
    await fill(user, 'not-an-email', 'password1')
    await user.click(screen.getByRole('button', { name: 'Sign in' }))
    expect(screen.getByText('Enter a valid email address')).toBeInTheDocument()
    expect(screen.getByLabelText('Email')).toHaveAttribute('aria-invalid', 'true')
    expect(auth.calls).toEqual([])
  })

  it('signs in with the typed credentials', async () => {
    const { user, auth } = open()
    await screen.findByRole('button', { name: 'Sign in' })
    await fill(user, 'asha@example.com', 'password1')
    await user.click(screen.getByRole('button', { name: 'Sign in' }))
    await waitFor(() => expect(auth.calls).toEqual(['signIn:asha@example.com']))
  })

  it('shows the provider failure message and stays on the page', async () => {
    const { user, auth } = open()
    auth.failWith = new AuthFailure('Invalid login credentials')
    await screen.findByRole('button', { name: 'Sign in' })
    await fill(user, 'asha@example.com', 'password1')
    await user.click(screen.getByRole('button', { name: 'Sign in' }))
    expect(await screen.findByText('Invalid login credentials')).toBeInTheDocument()
    expect(screen.getByTestId('location')).toHaveTextContent('/login')
  })

  it('switches to sign-up, enforces the 8-character rule, then clears errors when switching back', async () => {
    const { user, auth } = open()
    await user.click(await screen.findByRole('button', { name: 'New here? Create an account' }))
    expect(screen.getByText('Create your account')).toBeInTheDocument()

    await fill(user, 'asha@example.com', 'short')
    await user.click(screen.getByRole('button', { name: 'Sign up' }))
    expect(screen.getByText('Use at least 8 characters')).toBeInTheDocument()
    expect(auth.calls).toEqual([])

    await user.click(screen.getByRole('button', { name: 'Have an account? Sign in' }))
    expect(screen.queryByText('Use at least 8 characters')).not.toBeInTheDocument()
    expect(screen.getByText('Welcome back')).toBeInTheDocument()
  })

  it('tells the user to confirm their email when the project requires it', async () => {
    const { user, auth } = open()
    auth.signUpResult = 'confirmationRequired'
    await user.click(await screen.findByRole('button', { name: 'New here? Create an account' }))
    await fill(user, 'asha@example.com', 'password1')
    await user.click(screen.getByRole('button', { name: 'Sign up' }))
    expect(await screen.findByText(/Check your email to confirm/)).toBeInTheDocument()
    expect(auth.calls).toEqual(['signUp:asha@example.com'])
    expect(screen.getByRole('button', { name: 'Sign in' })).toBeInTheDocument() // back in sign-in mode
  })

  it('starts Google sign-in', async () => {
    const { user, auth } = open()
    await user.click(await screen.findByRole('button', { name: 'Continue with Google' }))
    expect(auth.calls).toEqual(['google'])
  })

  it('explains when Google sign-in is unavailable', async () => {
    const { user, auth } = open()
    auth.failWith = new AuthFailure('Google sign-in is not enabled for this project yet. Use email instead.')
    await user.click(await screen.findByRole('button', { name: 'Continue with Google' }))
    expect(await screen.findByText(/not enabled for this project/)).toBeInTheDocument()
  })

  it('falls back to a generic message for unexpected errors', async () => {
    const { user, auth } = open()
    auth.signIn = async () => {
      throw new Error('socket hang up (internal detail)')
    }
    await screen.findByRole('button', { name: 'Sign in' })
    await fill(user, 'asha@example.com', 'password1')
    await user.click(screen.getByRole('button', { name: 'Sign in' }))
    expect(await screen.findByText(/Something went wrong/)).toBeInTheDocument()
    expect(screen.queryByText(/socket hang up/)).not.toBeInTheDocument()
  })
})
