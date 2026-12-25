// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

// Made-up data for the tests in this folder.
import { addDays } from './dates.ts'
import { emptyDoc, type Doc, type Period, type Settings } from './types.ts'

export const demoStarts = ['2026-07-06', '2026-08-03', '2026-09-02', '2026-09-30', '2026-10-28', '2026-11-27']

export function docOf(periods: Period[], extra: Partial<Omit<Doc, 'settings'>> = {}, settings: Partial<Settings> = {}): Doc {
  const doc = emptyDoc()
  return { ...doc, ...extra, periods, settings: { ...doc.settings, ...settings } }
}

export const period = (start: string, days = 5): Period => ({ start, end: addDays(start, days - 1) })

export const demo = () => docOf(demoStarts.map((s) => period(s, s === '2026-09-02' ? 6 : 5)))

export const demoOpen = () => {
  const doc = demo()
  doc.periods[5] = { start: '2026-11-27' }
  return doc
}

// Periods whose cycles have the given lengths.
export function fromLengths(lengths: number[], first = '2026-01-01'): Period[] {
  let start = first
  return [period(start), ...lengths.map((n) => period((start = addDays(start, n))))]
}
