import { SKILL_LEVELS, type ProfilePatch, type SkillLevel } from '../profile/types'

export interface OnboardingValues {
  displayName: string
  skillLevel: SkillLevel | ''
  hoursPerDay: string // kept as text so users can type freely
  workingDays: number[]
  notifEnabled: boolean
  reminderTime: string // "HH:MM" from <input type="time">
}

export type OnboardingErrors = Partial<
  Record<'displayName' | 'skillLevel' | 'hoursPerDay' | 'workingDays' | 'reminderTime', string>
>

export const DEFAULT_VALUES: OnboardingValues = {
  displayName: '',
  skillLevel: '',
  hoursPerDay: '2',
  workingDays: [1, 2, 3, 4, 5],
  notifEnabled: true,
  reminderTime: '19:00',
}

/** Same limits the API enforces, so users get instant feedback. */
export function validateOnboarding(v: OnboardingValues): OnboardingErrors {
  const errors: OnboardingErrors = {}

  const name = v.displayName.trim()
  if (!name) errors.displayName = 'Enter a name'
  else if (name.length > 80) errors.displayName = 'Use 80 characters or fewer'

  if (!v.skillLevel || !SKILL_LEVELS.includes(v.skillLevel)) errors.skillLevel = 'Choose a skill level'

  const hours = Number(v.hoursPerDay)
  if (v.hoursPerDay.trim() === '' || !Number.isFinite(hours)) errors.hoursPerDay = 'Enter the hours you can work per day'
  else if (hours < 0.5 || hours > 16) errors.hoursPerDay = 'Choose between 0.5 and 16 hours'

  if (v.workingDays.length === 0) errors.workingDays = 'Pick at least one working day'

  if (v.notifEnabled && !/^([01]\d|2[0-3]):[0-5]\d$/.test(v.reminderTime)) {
    errors.reminderTime = 'Choose a reminder time'
  }
  return errors
}

/** Builds the PATCH /me body. Call only after validateOnboarding() returned no errors. */
export function buildOnboardingPatch(v: OnboardingValues, timezone: string): ProfilePatch {
  return {
    display_name: v.displayName.trim(),
    skill_level: v.skillLevel as SkillLevel,
    hours_per_day: Number(v.hoursPerDay),
    working_days: [...new Set(v.workingDays)].sort((a, b) => a - b),
    timezone,
    reminder_time: v.notifEnabled ? `${v.reminderTime}:00` : null,
    notif_enabled: v.notifEnabled,
    onboarding_completed: true,
  }
}
