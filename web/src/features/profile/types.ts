export const SKILL_LEVELS = ['beginner', 'intermediate', 'advanced'] as const
export type SkillLevel = (typeof SKILL_LEVELS)[number]

/** Mirrors the API's ProfileOut (snake_case, as sent over the wire). */
export interface Profile {
  id: string
  display_name: string | null
  skill_level: SkillLevel | null
  timezone: string
  reminder_time: string | null // "HH:MM:SS"
  quiet_hours_start: string | null
  quiet_hours_end: string | null
  hours_per_day: number | null
  working_days: number[] | null // ISO: 1 = Mon ... 7 = Sun
  notif_enabled: boolean
  onboarding_completed: boolean
}

/** Mirrors the API's ProfileUpdate: only present fields are changed. */
export type ProfilePatch = Partial<Omit<Profile, 'id'>>

export const DAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const
