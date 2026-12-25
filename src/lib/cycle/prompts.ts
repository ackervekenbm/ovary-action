// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

// What the app asks her, most useful first. It never changes or discards an entry by itself.
import type { Analysis } from './analyse.ts'
import { addDays, daysBetween } from './dates.ts'
import type { Doc } from './types.ts'

export type Prompt = { kind: 'missedEntry' | 'tooClose' | 'overlap' | 'periodEnd'; start: string }

export function prompts(doc: Doc, a: Analysis): Prompt[] {
  const periods = doc.periods.filter((p) => p.start <= a.today).sort((x, y) => x.start.localeCompare(y.start))
  // Newest first within each kind.
  const ask = (kind: Prompt['kind'], starts: string[]) => starts.reverse().map((start) => ({ kind, start }))
  const pairs = periods.slice(1).map((p, i) => ({ before: periods[i]!, p }))
  const overlaps = ({ before, p }: (typeof pairs)[number]) => !!before.end && p.start <= before.end

  return [
    ...ask(
      'periodEnd',
      a.cycles.filter((c) => c.open && a.today > addDays(c.start, c.periodDays - 1)).map((c) => c.start),
    ),
    ...ask('overlap', pairs.filter(overlaps).map((x) => x.p.start)),
    ...ask(
      'tooClose',
      pairs.filter((x) => !overlaps(x) && !x.p.closeOk && daysBetween(x.before.start, x.p.start) < 15).map((x) => x.p.start),
    ),
    ...ask(
      'missedEntry',
      a.cycles.filter((c) => c.askGap).map((c) => addDays(c.end!, 1)),
    ),
  ]
}
