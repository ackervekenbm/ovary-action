// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

// What the settings screens accept, and ending a pause.
import { addDays, isDate, tooOld } from '../cycle/dates.ts'
import type { Doc, Pause } from '../cycle/types.ts'

// Undefined for an empty field, null for anything that is not a whole number in the range.
export function parseNumber(text: string, min: number, max: number): number | null | undefined {
  const trimmed = text.trim()
  if (!trimmed) return undefined
  const n = Number(trimmed)
  return /^\d+$/.test(trimmed) && n >= min && n <= max ? n : null
}

// Birth years of someone from 8 to 100.
export const yearRange = (today: string): [number, number] => {
  const year = Number(today.slice(0, 4))
  return [year - 100, year - 8]
}

export type PauseProblem = 'missing' | 'year' | 'future' | 'order' | 'overlap'

// `index`: the pause being changed, or -1 for a new one. `to` is the last paused day.
export function pauseProblem(pauses: Pause[], next: Pause, index: number, today: string): PauseProblem | null {
  if (!next.from) return 'missing'
  if (tooOld(next.from) || (next.to && !isDate(next.to))) return 'year'
  if (next.from > today) return 'future'
  if (next.to && next.to < next.from) return 'order'
  const overlaps = pauses.some(
    (p, i) => i !== index && (!next.to || p.from <= next.to) && (!p.to || p.to >= next.from),
  )
  return overlaps ? 'overlap' : null
}

export const openPause = (doc: Doc, today: string): Pause | undefined =>
  doc.pauses.find((p) => p.from <= today && (!p.to || p.to >= today))

// Over from today: the last paused day is yesterday. One that started today never happened.
export function endPause(doc: Doc, from: string, today: string): void {
  const last = addDays(today, -1)
  if (from > last) doc.pauses = doc.pauses.filter((p) => p.from !== from)
  else for (const p of doc.pauses) if (p.from === from) p.to = last
}

// Asked on stopping hormonal birth control that no pause records: the pause would end at `to`.
// `first`, for an unknown first day, is the earliest logged period that no earlier pause
// stands before; after a pause without a reason, whose older cycles still count, the day after it.
export function pastPill(doc: Doc, today: string): { first: string; to: string; afterPause: boolean } | null {
  const running = openPause(doc, today)
  const to = addDays(running?.from ?? today, -1)
  const starts = doc.periods.map((p) => p.start).filter((s) => s <= to && !tooOld(s)).sort()
  const last = starts.at(-1)
  if (!last || doc.pauses.some((p) => p.reason === 'hormonal' && (!p.to || p.to >= last))) return null
  const before = doc.pauses.filter((p) => p.to && p.to < to).sort((x, y) => x.to!.localeCompare(y.to!)).at(-1)
  const since = starts.find((s) => !before || s > before.to!)
  if (!since) return null
  const afterPause = before?.reason === 'none'
  return { first: afterPause ? addDays(before.to!, 1) : since, to, afterPause }
}

// What a document holds, to show before it replaces anything.
export function overview(doc: Doc) {
  const days = Object.keys(doc.days)
  const dates = [...doc.periods.flatMap((x) => [x.start, x.end ?? x.start]), ...days].sort()
  return { periods: doc.periods.length, entries: days.length, from: dates[0], to: dates.at(-1) }
}
