// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

// What the month shows: which days, and which marks. The meaning comes from the calculations.
import { dayInfo, inPause, type Analysis, type DayInfo } from './cycle/analyse.ts'
import { addDays } from './cycle/dates.ts'
import type { Doc } from './cycle/types.ts'

// The whole weeks that cover a month (YYYY-MM).
export function monthGrid(month: string, weekStart: 0 | 1): string[][] {
  const first = `${month}-01`
  let date = addDays(first, -((new Date(first).getUTCDay() - weekStart + 7) % 7))
  const weeks: string[][] = []
  while (date.slice(0, 7) <= month) {
    weeks.push(Array.from({ length: 7 }, (_, i) => addDays(date, i)))
    date = addDays(date, 7)
  }
  return weeks
}

// The day as the settings ask for it: with fertile days turned off, nothing may give them away.
export function shownDay(a: Analysis, doc: Doc, date: string): DayInfo {
  const info = dayInfo(a, date)
  if (doc.settings.showFertile) return info
  // The other phases are placed by the fertile estimate, so they would show where it is.
  // An open period's usual length is placed like a phase, so only its logged days keep theirs.
  const phase = info.phase === 'overdue' || (info.phase === 'period' && info.period === 'logged') ? info.phase : null
  return { ...info, fertile: null, fertileDays: undefined, ovulation: false, chance: 'unknown', phase }
}

// Why the chance on a day can't be estimated. Today's reasons hold only from the running cycle on,
// except hormonal birth control, whose start the app doesn't know.
// With unprotected sex hidden, the pill taken after it is not named either.
export function whyUnknown(a: Analysis, date: string, showSex: boolean) {
  if (inPause(a.pauses, date)) return 'paused'
  if (a.hormonal && a.cycles[0] && date >= a.cycles[0].start) return 'hormonal'
  const running = a.cycles.at(-1)
  if (!running || date < running.start) return 'other'
  if (a.state.kind === 'late') return 'late'
  if (a.unreliable) return showSex ? 'emergencyPill' : 'other'
  if (a.lengths.length < 3) return 'fewCycles'
  if (a.regularity === 'irregular') return 'irregular'
  const { estimatedDay, cycleDay, length } = dayInfo(a, date)
  // With a regular label, a day that could be placed and still has no chance is one an early start could reach.
  const shifts = (estimatedDay && cycleDay) || (length && a.regularity === 'regular')
  return shifts && !running.unknown ? 'startShifts' : 'other'
}

export type Marks = {
  band: 'logged' | 'expected' | 'fertile' | null
  starts: boolean // the band is rounded off on this side; a week break does not
  ends: boolean
  coming: boolean // fertile days after today are outlined, not filled
  likeliest: boolean
  ovulation: boolean // the one day it is estimated on
  possible: boolean // a period may also fall here
  entry: boolean
  sex: boolean
}

export function marks(a: Analysis, doc: Doc, date: string): Marks {
  const bandOn = (day: string) => {
    const info = shownDay(a, doc, day)
    if (info.period === 'logged' || info.period === 'expected') return info.period
    return info.fertile ? 'fertile' : null
  }
  // Logged and expected days of one period join.
  const shape = (band: Marks['band']) => (band === 'expected' ? 'logged' : band)
  const info = shownDay(a, doc, date)
  const band = bandOn(date)
  const { showPossible, showSex } = doc.settings
  // Without that setting, neither sex nor the pill after it may leave a trace.
  const hidden = showSex ? ['unprotectedSex'] : ['unprotectedSex', 'emergencyPill']
  const day = doc.days[date]
  return {
    band,
    starts: !!band && shape(bandOn(addDays(date, -1))) !== shape(band),
    ends: !!band && shape(bandOn(addDays(date, 1))) !== shape(band),
    coming: date > a.today,
    likeliest: band === 'fertile' && info.fertile === 'higher',
    ovulation: !!info.ovulation,
    possible: showPossible && info.period === 'possible',
    entry: Object.keys(day ?? {}).some((key) => !hidden.includes(key)),
    sex: showSex && !!day?.unprotectedSex,
  }
}
