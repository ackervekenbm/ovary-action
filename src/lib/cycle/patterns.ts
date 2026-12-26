// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

// What the entries themselves repeat: before a period, during it, and on the likeliest fertile days.
import type { Analysis, DayInfo } from './analyse.ts'
import { addDays } from './dates.ts'
import type { Doc, Mood, Symptom } from './types.ts'

export type Pattern = { what: Symptom | 'lowEnergy' | Mood; when: 'before' | 'period' | 'fertile'; seen: number; of: number }

const days = (from: string, count: number) => Array.from({ length: Math.max(count, 0) }, (_, i) => addDays(from, i))

export function patterns(doc: Doc, a: Analysis): Pattern[] {
  const windows: Record<Pattern['when'], string[][]> = {
    before: a.cycles.map((c) => days(addDays(c.start, -5), 5)),
    // Only the confirmed days: the usual length of an open period is an estimate.
    period: a.cycles.map((c) => days(c.start, c.confirmedDays)),
    // The higher days of a finished cycle: day length-16 to length-12.
    fertile: a.cycles.flatMap((c) => {
      if (!c.length || c.unknown) return []
      const first = Math.max(c.length - 16, 1)
      return [days(addDays(c.start, first - 1), c.length - 12 - first + 1)]
    }),
  }

  return (['before', 'period', 'fertile'] as const).flatMap((when) => {
    // Only the windows with an entry count.
    const logged = windows[when]
      .map((w) => w.flatMap((d) => (Object.values(doc.days[d] ?? {}).some((v) => !Array.isArray(v) || v.length) ? [doc.days[d]!] : [])))
      .filter((entries) => entries.length)
    const found = logged.map(
      (entries) =>
        new Set<Pattern['what']>(
          entries.flatMap((e) => [
            ...(e.symptoms ?? []),
            ...(e.moods ?? []),
            ...(e.energy && e.energy <= 2 ? (['lowEnergy'] as const) : []),
          ]),
        ),
    )
    const of = logged.length
    if (of < 3) return []
    return [...new Set(found.flatMap((s) => [...s]))]
      .sort()
      .map((what) => ({ what, when, seen: found.filter((s) => s.has(what)).length, of }))
      .filter((p) => p.seen * 2 > of)
  })
}

// Those that belong beside a day: its phase picks the window they were seen in.
export function patternsFor(list: Pattern[], { phase, chance }: Pick<DayInfo, 'phase' | 'chance'>): Pattern[] {
  const when =
    phase === 'period' ? 'period' : phase === 'late' ? 'before' : phase === 'fertile' && chance === 'higher' ? 'fertile' : null
  return list.filter((p) => p.when === when)
}
