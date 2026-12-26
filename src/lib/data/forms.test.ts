// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

import { describe, expect, it } from 'vitest'
import { emptyDoc, type Pause } from '../cycle/types.ts'
import { endPause, openPause, parseNumber, pauseProblem, yearRange } from './forms.ts'

const today = '2026-12-10'

describe('parseNumber', () => {
  it('takes a plausible number, nothing for an empty field, and null for the rest', () => {
    expect(parseNumber(' 28 ', 15, 90)).toBe(28)
    expect(parseNumber('15', 15, 90)).toBe(15)
    expect(parseNumber('90', 15, 90)).toBe(90)
    expect(parseNumber('', 15, 90)).toBeUndefined()
    for (const text of ['14', '91', '28.5', '2e1', 'x', '-28']) expect(parseNumber(text, 15, 90)).toBeNull()
  })

  it('knows which birth years are plausible', () => {
    expect(yearRange(today)).toEqual([1926, 2018])
  })
})

describe('pauses', () => {
  const pauses: Pause[] = [{ from: '2026-03-01', to: '2026-03-31', reason: 'none' }]
  const problem = (from: string, to?: string, index = -1) =>
    pauseProblem(pauses, { from, to, reason: 'pregnancy' }, index, today)

  it('refuses a missing or future first day, a wrong order and an overlap', () => {
    expect(problem('')).toBe('missing')
    expect(problem('2026-12-11')).toBe('future')
    expect(problem('2026-05-02', '2026-05-01')).toBe('order')
    expect(problem('2026-03-31')).toBe('overlap')
    expect(problem('2026-01-01')).toBe('overlap')
    expect(problem('2026-01-01', '2026-03-01')).toBe('overlap')
    expect(problem('2026-04-01')).toBeNull()
    expect(problem('2026-01-01', '2026-02-28')).toBeNull()
    expect(problem('2026-03-02', undefined, 0)).toBeNull()
  })

  it('ends a pause on the day before, or removes one that started today', () => {
    const doc = { ...emptyDoc(), pauses: [{ from: '2026-12-01', reason: 'hormonal' as const }] }
    expect(openPause(doc, today)).toEqual(doc.pauses[0])
    endPause(doc, '2026-12-01', today)
    expect(doc.pauses).toEqual([{ from: '2026-12-01', to: '2026-12-09', reason: 'hormonal' }])
    expect(openPause(doc, today)).toBeUndefined()
    const fresh = { ...emptyDoc(), pauses: [{ from: today, reason: 'hormonal' as const }] }
    endPause(fresh, today, today)
    expect(fresh.pauses).toEqual([])
  })
})
