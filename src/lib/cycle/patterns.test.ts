// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

import { describe, expect, it } from 'vitest'
import { analyse } from './analyse.ts'
import { addDays } from './dates.ts'
import { docOf, fromLengths } from './fixtures.ts'
import { patterns } from './patterns.ts'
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
