// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

import { describe, expect, it } from 'vitest'
import { analyse } from './analyse.ts'
import { addDays } from './dates.ts'
import { docOf, fromLengths } from './fixtures.ts'
import { patternsFor, type Pattern, patterns } from './patterns.ts'
import type { DayInfo } from './analyse.ts'
import type { DayEntry } from './types.ts'

const periods = fromLengths([28, 28, 28, 28])
const run = (entries: [number, number, DayEntry][]) => {
  const days = Object.fromEntries(entries.map(([i, offset, e]) => [addDays(periods[i]!.start, offset), e]))
  const doc = docOf(periods, { days })
  return patterns(doc, analyse(doc, addDays(periods.at(-1)!.start, 10)))
}
const cramps: DayEntry = { symptoms: ['cramps'] }
const note: DayEntry = { note: 'x' }

describe('patterns', () => {
  it('counts only the periods she logged something in', () => {
    const logged = run([
      [0, 0, cramps],
      [1, 1, cramps],
      [2, 2, cramps],
      [3, 0, note],
    ])
    expect(logged).toEqual([{ what: 'cramps', when: 'period', seen: 3, of: 4 }])
  })

  it('looks only at the period days she confirmed', () => {
    const doc = docOf(periods.map(({ start }) => ({ start })), {
      days: Object.fromEntries(periods.slice(0, 3).map((p) => [addDays(p.start, 4), cramps])),
    })
    expect(patterns(doc, analyse(doc, '2026-12-01')).filter((p) => p.when === 'period')).toEqual([])
  })

  it('gives nothing for 2 cycles or exactly half', () => {
    expect(run([[0, 0, cramps], [1, 0, cramps]])).toEqual([])
    expect(run([[0, 0, cramps], [1, 0, cramps], [2, 0, note], [3, 0, note]])).toEqual([])
  })

  it('does not count an entry with only empty lists', () => {
    const empty: DayEntry = { symptoms: [], moods: [] }
    expect(run([[0, 0, cramps], [1, 0, cramps], [2, 0, cramps], [3, 0, empty]])).toEqual([
      { what: 'cramps', when: 'period', seen: 3, of: 3 },
    ])
  })

  it('finds low energy and moods before a period and on higher days', () => {
    const low: DayEntry = { energy: 2, moods: ['irritable'] }
    // 1 to 5 days before a start; higher days of a 28-day cycle are 12 to 16.
    expect(run([[1, -1, low], [2, -5, low], [3, -3, low], [4, -6, low]])).toEqual([
      { what: 'irritable', when: 'before', seen: 3, of: 3 },
      { what: 'lowEnergy', when: 'before', seen: 3, of: 3 },
    ])
    expect(run([[0, 11, low], [1, 15, low], [2, 13, { energy: 3, moods: ['irritable'] }]])).toEqual([
      { what: 'irritable', when: 'fertile', seen: 3, of: 3 },
      { what: 'lowEnergy', when: 'fertile', seen: 2, of: 3 },
    ])
  })
})

describe('patternsFor', () => {
  const list: Pattern[] = (['before', 'period', 'fertile'] as const).map((when) => ({ what: 'tired', when, seen: 3, of: 3 }))
  const day = (phase: DayInfo['phase'], chance: DayInfo['chance'] = 'lower') => patternsFor(list, { phase, chance }).map((p) => p.when)

  it('picks the window the day belongs to', () => {
    expect([day('period'), day('late'), day('fertile', 'higher')]).toEqual([['period'], ['before'], ['fertile']])
    expect([day('fertile', 'possible'), day('after'), day('luteal'), day('overdue'), day(null)]).toEqual([[], [], [], [], []])
  })
})
