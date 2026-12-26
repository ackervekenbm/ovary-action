// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

// A made-up document for tests and screenshots. No real data.
import { demo } from '../cycle/fixtures.ts'
import type { DayEntry, Doc } from '../cycle/types.ts'

const days: Record<string, DayEntry> = {
  '2026-09-09': { moods: ['happy'], energy: 4 },
  '2026-09-16': { moods: ['calm'], energy: 4, note: 'Long bike ride, felt great.' },
  '2026-09-27': { moods: ['irritable'], energy: 2, symptoms: ['bloating', 'soreBreasts'] },
  '2026-09-30': { flow: 'medium', energy: 2, symptoms: ['cramps', 'tired'] },
  '2026-10-01': { flow: 'heavy', energy: 2, symptoms: ['cramps', 'backPain'], painStoppedMe: true },
  '2026-10-02': { flow: 'medium', moods: ['low'] },
  '2026-10-03': { flow: 'light' },
  '2026-10-12': { moods: ['happy'], energy: 5 },
  '2026-10-18': { flow: 'spotting' },
  '2026-10-25': { moods: ['upAndDown'], energy: 2, symptoms: ['headache', 'spots'] },
  '2026-10-28': { flow: 'medium', energy: 3, symptoms: ['cramps'] },
  '2026-10-29': { flow: 'heavy', energy: 2, symptoms: ['cramps', 'headache'] },
  '2026-10-30': { flow: 'medium' },
  '2026-11-01': { flow: 'light', moods: ['calm'], energy: 3 },
  '2026-11-08': { moods: ['happy'], energy: 4, note: 'Slept well all week.' },
  '2026-11-10': { unprotectedSex: true },
  '2026-11-19': { moods: ['anxious'], symptoms: ['poorSleep'] },
  '2026-11-24': { moods: ['irritable', 'low'], energy: 2, symptoms: ['soreBreasts', 'bloating'] },
  '2026-11-27': { flow: 'medium', energy: 2, symptoms: ['cramps', 'tired'] },
  '2026-11-28': { flow: 'heavy', symptoms: ['cramps'], note: 'Stayed in with a hot water bottle.' },
  '2026-11-29': { flow: 'medium' },
  '2026-12-01': { flow: 'light', moods: ['calm'] },
  '2026-12-06': { moods: ['happy'], energy: 4 },
  '2026-12-09': { moods: ['calm'], energy: 4, note: 'Good run this morning.' },
}

export const demoDoc = (): Doc => ({ ...demo(), days: structuredClone(days) })
