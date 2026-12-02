import { describe, expect, it } from 'vitest'

import { buildOnboardingPatch, DEFAULT_VALUES, validateOnboarding, type OnboardingValues } from './form'

const valid: OnboardingValues = { ...DEFAULT_VALUES, displayName: 'Asha', skillLevel: 'beginner' }
const check = (over: Partial<OnboardingValues>) => validateOnboarding({ ...valid, ...over })

describe('validateOnboarding', () => {
  it('accepts a complete form', () => expect(validateOnboarding(valid)).toEqual({}))

  it('requires a name and caps its length at the API limit', () => {
    expect(check({ displayName: '   ' }).displayName).toBe('Enter a name')
    expect(check({ displayName: 'x'.repeat(81) }).displayName).toMatch(/80/)
    expect(check({ displayName: 'x'.repeat(80) }).displayName).toBeUndefined()
  })

  it('requires a skill level', () => {
    expect(check({ skillLevel: '' }).skillLevel).toBe('Choose a skill level')
  })

  it.each([['0'], ['0.4'], ['16.5'], ['abc'], ['']])('rejects %j hours per day', (h) => {
    expect(check({ hoursPerDay: h }).hoursPerDay).toBeDefined()
  })
  it.each([['0.5'], ['2'], ['16']])('accepts %s hours per day', (h) => {
    expect(check({ hoursPerDay: h }).hoursPerDay).toBeUndefined()
  })

  it('requires at least one working day', () => {
    expect(check({ workingDays: [] }).workingDays).toBe('Pick at least one working day')
  })

  it('only validates the reminder time when reminders are on', () => {
    expect(check({ notifEnabled: true, reminderTime: '' }).reminderTime).toBeDefined()
    expect(check({ notifEnabled: true, reminderTime: '25:00' }).reminderTime).toBeDefined()
    expect(check({ notifEnabled: false, reminderTime: '' }).reminderTime).toBeUndefined()
  })
})

describe('buildOnboardingPatch', () => {
  it('produces the PATCH /me body the API expects', () => {
    expect(
      buildOnboardingPatch(
        { ...valid, displayName: '  Asha ', workingDays: [5, 1, 3, 3], hoursPerDay: '2.5', reminderTime: '07:05' },
        'Asia/Kolkata',
      ),
    ).toEqual({
      display_name: 'Asha',
      skill_level: 'beginner',
      hours_per_day: 2.5,
      working_days: [1, 3, 5],
      timezone: 'Asia/Kolkata',
      reminder_time: '07:05:00',
      notif_enabled: true,
      onboarding_completed: true,
    })
  })

  it('clears the reminder time when reminders are off', () => {
    const patch = buildOnboardingPatch({ ...valid, notifEnabled: false }, 'UTC')
    expect(patch.reminder_time).toBeNull()
    expect(patch.notif_enabled).toBe(false)
  })
})
