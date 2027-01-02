// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

import { describe, expect, it } from 'vitest'
import { emptyDoc, type Pause } from '../cycle/types.ts'
import { endPause, openPause, parseNumber, pastPill, pauseProblem, yearRange } from './forms.ts'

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
    expect(problem('0026-05-01')).toBe('year')
    expect(problem('2026-05-01', '20261-05-02')).toBe('year')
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

describe('pastPill: the pause to ask about on stopping hormonal birth control', () => {
  const doc = (pauses: Pause[] = []) => ({
    ...emptyDoc(),
    periods: [{ start: '2026-10-01' }, { start: '2026-11-01' }],
    pauses,
  })

  it('does not offer a mistyped year stored earlier', () => {
    const old = doc()
    old.periods.unshift({ start: '0026-05-04' })
    expect(pastPill(old, today)?.first).toBe('2026-10-01')
  })

  it('ends yesterday, with the first logged period to fall back on', () => {
    expect(pastPill(doc(), today)).toEqual({ first: '2026-10-01', to: '2026-12-09', afterPause: false })
  })

  it('asks nothing without an earlier period, or when a hormonal pause covers the last one', () => {
    expect(pastPill(emptyDoc(), today)).toBeNull()
    expect(pastPill(doc([{ from: '2026-10-01', to: '2026-11-20', reason: 'hormonal' }]), today)).toBeNull()
    expect(pastPill(doc([{ from: '2026-10-01', to: '2026-10-20', reason: 'hormonal' }]), today)).not.toBeNull()
  })

  it('falls back to a day that no earlier pause covers', () => {
    const after = (reason: Pause['reason']) => pastPill(doc([{ from: '2026-10-05', to: '2026-10-10', reason }]), today)!
    expect(after('miscarriage')).toMatchObject({ first: '2026-11-01', afterPause: false })
    // With no reason the older cycles still count, so everything since the pause goes in.
    expect(after('none')).toMatchObject({ first: '2026-10-11', afterPause: true })
    for (const reason of ['miscarriage', 'none'] as const) {
      const pauses: Pause[] = [{ from: '2026-10-05', to: '2026-10-10', reason }]
      const { first, to } = pastPill(doc(pauses), today)!
      expect(pauseProblem(pauses, { from: first, to, reason: 'hormonal' }, -1, today)).toBeNull()
    }
  })

  it('ends before another pause that is running', () => {
    expect(pastPill(doc([{ from: '2026-12-01', reason: 'pregnancy' }]), today)!.to).toBe('2026-11-30')
  })
})
