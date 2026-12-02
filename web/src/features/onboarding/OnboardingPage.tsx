import { useState, type FormEvent } from 'react'

import { Button, Card, ErrorText, TextField } from '../../components/ui'
import { describeError } from '../../lib/api'
import { getBrowserTimezone } from '../../lib/timezone'
import { DAY_LABELS, SKILL_LEVELS } from '../profile/types'
import { useUpdateProfile } from '../profile/hooks'
import {
  buildOnboardingPatch,
  DEFAULT_VALUES,
  validateOnboarding,
  type OnboardingErrors,
  type OnboardingValues,
} from './form'

const FIRST_FIELD_ID: Record<keyof OnboardingErrors, string> = {
  displayName: 'displayName',
  skillLevel: 'skill-beginner',
  hoursPerDay: 'hoursPerDay',
  workingDays: 'day-1',
  reminderTime: 'reminderTime',
}

const SKILL_COPY: Record<(typeof SKILL_LEVELS)[number], string> = {
  beginner: 'New to building projects',
  intermediate: 'Comfortable, want structure',
  advanced: 'Experienced, want speed',
}

export function OnboardingPage() {
  const [values, setValues] = useState<OnboardingValues>(DEFAULT_VALUES)
  const [errors, setErrors] = useState<OnboardingErrors>({})
  const update = useUpdateProfile()
  const timezone = getBrowserTimezone()

  const set = <K extends keyof OnboardingValues>(key: K, value: OnboardingValues[K]) => {
    setValues((v) => ({ ...v, [key]: value }))
    if (key in errors) setErrors((e) => ({ ...e, [key]: undefined }))
  }

  const toggleDay = (day: number) =>
    set(
      'workingDays',
      values.workingDays.includes(day)
        ? values.workingDays.filter((d) => d !== day)
        : [...values.workingDays, day],
    )

  function onSubmit(e: FormEvent) {
    e.preventDefault()
    const found = validateOnboarding(values)
    setErrors(found)
    const firstInvalid = (Object.keys(FIRST_FIELD_ID) as (keyof OnboardingErrors)[]).find((k) => found[k])
    if (firstInvalid) {
      document.getElementById(FIRST_FIELD_ID[firstInvalid])?.focus()
      return
    }
    update.mutate(buildOnboardingPatch(values, timezone))
  }

  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-8 sm:py-12">
      <header className="mb-6">
        <h1 className="text-3xl font-bold tracking-tight">Set up BuildPath</h1>
        <p className="mt-2 text-slate-600 dark:text-slate-300">
          A few details so your plans fit the time you really have.
        </p>
      </header>

      <Card>
        <form onSubmit={onSubmit} noValidate className="flex flex-col gap-7">
          <TextField
            id="displayName"
            label="What should we call you?"
            autoComplete="given-name"
            maxLength={80}
            value={values.displayName}
            onChange={(v) => set('displayName', v)}
            error={errors.displayName}
          />

          <fieldset aria-describedby={errors.skillLevel ? 'skill-error' : undefined}>
            <legend className="mb-2 text-sm font-medium">Your skill level</legend>
            <div className="grid gap-2 sm:grid-cols-3">
              {SKILL_LEVELS.map((level) => (
                <label
                  key={level}
                  className={`flex min-h-11 cursor-pointer flex-col rounded-lg border p-3 text-sm has-[:checked]:border-indigo-600 has-[:checked]:bg-indigo-50 dark:has-[:checked]:bg-indigo-950 ${
                    errors.skillLevel ? 'border-red-500' : 'border-slate-300 dark:border-slate-700'
                  }`}
                >
                  <span className="flex items-center gap-2 font-medium capitalize">
                    <input
                      id={`skill-${level}`}
                      type="radio"
                      name="skillLevel"
                      value={level}
                      checked={values.skillLevel === level}
                      onChange={() => set('skillLevel', level)}
                    />
                    {level}
                  </span>
                  <span className="mt-1 text-slate-500 dark:text-slate-400">{SKILL_COPY[level]}</span>
                </label>
              ))}
            </div>
            {errors.skillLevel && <ErrorText id="skill-error">{errors.skillLevel}</ErrorText>}
          </fieldset>

          <TextField
            id="hoursPerDay"
            label="Hours you can work per day"
            type="number"
            inputMode="decimal"
            min={0.5}
            max={16}
            step={0.5}
            value={values.hoursPerDay}
            onChange={(v) => set('hoursPerDay', v)}
            error={errors.hoursPerDay}
            hint="Be realistic: BuildPath re-plans around what you actually finish."
            className="sm:max-w-40"
          />

          <fieldset aria-describedby={errors.workingDays ? 'days-error' : undefined}>
            <legend className="mb-2 text-sm font-medium">Working days</legend>
            <div className="flex flex-wrap gap-2">
              {DAY_LABELS.map((label, i) => {
                const day = i + 1
                const selected = values.workingDays.includes(day)
                return (
                  <button
                    key={label}
                    id={`day-${day}`}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => toggleDay(day)}
                    className={`min-h-11 min-w-14 rounded-full border px-4 text-sm font-medium transition-colors ${
                      selected
                        ? 'border-indigo-600 bg-indigo-600 text-white'
                        : 'border-slate-300 bg-white hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:hover:bg-slate-800'
                    }`}
                  >
                    {label}
                  </button>
                )
              })}
            </div>
            {errors.workingDays && <ErrorText id="days-error">{errors.workingDays}</ErrorText>}
          </fieldset>

          <div className="flex flex-col gap-4">
            <label className="flex min-h-11 items-center justify-between gap-4 text-sm font-medium">
              Daily reminders
              <input
                type="checkbox"
                role="switch"
                className="h-5 w-5"
                checked={values.notifEnabled}
                onChange={(e) => set('notifEnabled', e.target.checked)}
              />
            </label>
            {values.notifEnabled && (
              <TextField
                id="reminderTime"
                label="Reminder time"
                type="time"
                value={values.reminderTime}
                onChange={(v) => set('reminderTime', v)}
                error={errors.reminderTime}
                hint={`Uses your timezone: ${timezone}`}
                className="sm:max-w-40"
              />
            )}
          </div>

          {update.isError && <ErrorText>{describeError(update.error)}</ErrorText>}

          <Button type="submit" busy={update.isPending} className="w-full sm:w-auto sm:self-end">
            Finish setup
          </Button>
        </form>
      </Card>
    </main>
  )
}
