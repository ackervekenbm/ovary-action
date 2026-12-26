// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

// The stored document. Strict: data this version does not know is refused, never silently dropped.
import { z } from 'zod'
import { isDate } from './dates.ts'

const date = z.string().refine(isDate, 'not a date')
const flag = z.literal(true).optional()

const flow = z.enum(['none', 'spotting', 'light', 'medium', 'heavy'])
const mood = z.enum(['calm', 'happy', 'irritable', 'low', 'anxious', 'upAndDown'])
const symptom = z.enum([
  'tired',
  'bloating',
  'cramps',
  'headache',
  'soreBreasts',
  'backPain',
  'spots',
  'poorSleep',
  'bleedingAfterSex',
])
const energy = z.literal([1, 2, 3, 4, 5])

// runningOn: the last day it was said to be still going.
// closeOk: the user confirmed this start and the one under 15 days before it.
// missedBefore: true, an entry is missing before this period; false, the long gap is confirmed.
const period = z
  .strictObject({
    start: date,
    end: date.optional(),
    runningOn: date.optional(),
    missedBefore: z.boolean().optional(),
    closeOk: flag,
  })
  .refine((p) => !p.end || p.end >= p.start, 'ends before it starts')
  .refine((p) => !p.runningOn || p.runningOn >= p.start, 'still going before it starts')

const dayEntry = z.strictObject({
  flow: flow.optional(),
  moods: z.array(mood).optional(),
  energy: energy.optional(),
  symptoms: z.array(symptom).optional(),
  painStoppedMe: flag,
  note: z.string().optional(),
  unprotectedSex: flag,
  emergencyPill: flag,
})

const pauseReason = z.enum(['hormonal', 'pregnancy', 'afterBirth', 'breastfeeding', 'miscarriage', 'none'])

// `to` is the last paused day.
const pause = z
  .strictObject({ from: date, to: date.optional(), reason: pauseReason })
  .refine((p) => !p.to || p.to >= p.from, 'ends before it starts')

const birthControl = z.enum(['none', 'hormonal', 'copperIud', 'condoms', 'other'])

const settings = z.strictObject({
  language: z.enum(['en', 'pl']).optional(),
  theme: z.string(),
  weekStart: z.literal([0, 1]),
  showFertile: z.boolean(),
  showPossible: z.boolean(),
  showSex: z.boolean(),
  birthYear: z.number().int().min(1900).max(2100).optional(),
  typicalCycle: z.number().int().min(15).max(90).optional(),
  birthControl: birthControl.optional(),
})

export const docSchema = z.strictObject({
  version: z.literal(2),
  periods: z.array(period),
  days: z.record(date, dayEntry),
  pauses: z.array(pause),
  settings,
})

export type Flow = z.infer<typeof flow>
export type Mood = z.infer<typeof mood>
export type Symptom = z.infer<typeof symptom>
export type Energy = z.infer<typeof energy>
export type Period = z.infer<typeof period>
export type DayEntry = z.infer<typeof dayEntry>
export type PauseReason = z.infer<typeof pauseReason>
export type Pause = z.infer<typeof pause>
export type BirthControl = z.infer<typeof birthControl>
export type Settings = z.infer<typeof settings>
export type Doc = z.infer<typeof docSchema>

export const emptyDoc = (): Doc => ({
  version: 2,
  periods: [],
  days: {},
  pauses: [],
  settings: { theme: 'watercolour', weekStart: 0, showFertile: true, showPossible: true, showSex: false },
})
