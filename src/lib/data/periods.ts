// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

// Changes to her periods, made on the document inside `edit`. Nothing here stores anything.
import { analyse } from '../cycle/analyse.ts'
import { addDays, daysBetween, today as localToday } from '../cycle/dates.ts'
import type { Doc, Period } from '../cycle/types.ts'

function notAfter(today: string, ...dates: (string | undefined)[]) {
  if (dates.some((d) => d && d > today)) throw new Error('a period date is after today')
}

const byStart = (a: Period, b: Period) => a.start.localeCompare(b.start)

// `missedBefore` and `closeOk` answer for the gap to the previous period, so a new gap drops them.
function regap(doc: Doc, change: () => void): void {
  const previous = () => {
    const sorted = doc.periods.toSorted(byStart)
    return new Map(sorted.map((p, i) => [p.start, sorted[i - 1]?.start]))
  }
  const before = previous()
  change()
  doc.periods.sort(byStart)
  const after = previous()
  for (const p of doc.periods) {
    if (before.has(p.start) && before.get(p.start) === after.get(p.start)) continue
    delete p.missedBefore
    delete p.closeOk
  }
}

// Bleeding within 14 days after a period began is not asked about: it would invite a second period.
export const offersStart = (doc: Doc, date: string) =>
  !doc.periods.some((p) => p.start <= date && daysBetween(p.start, date) < 15)

// Inside a period, or on the day directly after one, this continues that period; on the day directly
// before one, that period starts earlier; otherwise it adds one.
export function startPeriod(doc: Doc, date: string, today = localToday()): void {
  notAfter(today, date)
  const p = doc.periods.toSorted(byStart).findLast((x) => x.start <= date)
  if (p) {
    // An open period lasts as long as the calculations say it may, and at least her usual length,
    // so bleeding after a day logged as "None" continues it instead of starting another.
    let last = p.end
    if (!last) {
      const a = analyse(doc, today)
      const days = a.cycles.find((c) => c.start === p.start)!.periodDays
      last = addDays(p.start, Math.max(days, a.periodLength.usual) - 1)
    }
    if (date <= addDays(last, 1)) {
      if (!p.end) {
        if (date > (p.runningOn ?? p.start)) p.runningOn = date
      } else if (date > p.end) {
        // Today means it has not ended after all; a past day is just one more day of it.
        if (date === today) {
          delete p.end
          p.runningOn = date
        } else p.end = date
      }
      return
    }
  }
  // An earlier, overlapping period may still cover the day.
  if (doc.periods.some((x) => x.start <= date && x.end && date <= x.end)) return
  const next = doc.periods.find((x) => x.start === addDays(date, 1))
  if (next) return regap(doc, () => (next.start = date))
  regap(doc, () => doc.periods.push({ start: date }))
}

// A past period she enters herself. Unlike startPeriod it never merges; an overlap is asked about.
export function addPeriod(doc: Doc, period: Period, today = localToday()): void {
  notAfter(today, period.start, period.end)
  if (doc.periods.some((p) => p.start === period.start)) throw new Error('there is already a period with that start')
  const added = Object.fromEntries(Object.entries(period).filter(([, v]) => v !== undefined)) as Period
  regap(doc, () => doc.periods.push(added))
}

export function endPeriod(doc: Doc, date: string, today = localToday()): void {
  notAfter(today, date)
  const p = doc.periods.toSorted(byStart).findLast((x) => x.start <= date)
  if (!p) throw new Error('no period to end')
  // A stale screen must not stretch a finished period; lengthening one goes through movePeriod.
  if (p.end && p.end < date) throw new Error('that period has already ended')
  p.end = date
  delete p.runningOn
}

export function removePeriod(doc: Doc, start: string): void {
  regap(doc, () => (doc.periods = doc.periods.filter((p) => p.start !== start)))
}

export function movePeriod(doc: Doc, start: string, next: Period, today = localToday()): void {
  notAfter(today, next.start, next.end, next.runningOn)
  const index = doc.periods.findIndex((p) => p.start === start)
  // Another tab may have removed it.
  if (index < 0) throw new Error('no period with that start')
  if (next.start !== start && doc.periods.some((p) => p.start === next.start))
    throw new Error('there is already a period with that start')
  const moved = Object.fromEntries(Object.entries(next).filter(([, v]) => v !== undefined)) as Period
  regap(doc, () => (doc.periods[index] = moved))
}
