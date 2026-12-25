// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

import { describe, expect, it } from 'vitest'
import { addDays, daysBetween, isDate, monthsBefore, today } from './dates.ts'

describe('dates', () => {
  it('reads today from the local clock', () => {
    expect(today(new Date(2026, 11, 9, 0, 1))).toBe('2026-12-09')
    expect(today(new Date(2026, 11, 9, 23, 59))).toBe('2026-12-09')
  })

  it.each([
    ['2026-12-31', 1, '2027-01-01'],
    ['2028-02-28', 1, '2028-02-29'],
    ['2028-02-29', 1, '2028-03-01'],
    ['2026-03-28', 2, '2026-03-30'],
    ['2026-10-24', 2, '2026-10-26'],
    ['2026-03-01', -1, '2026-02-28'],
  ])('%s plus %i days is %s', (date, n, result) => {
    expect(addDays(date, n)).toBe(result)
    expect(daysBetween(date, result)).toBe(n)
  })

  it.each([
    ['2026-12-25', 6, '2026-06-25'],
    ['2026-05-31', 3, '2026-02-28'],
    ['2028-05-31', 3, '2028-02-29'],
    ['2026-01-15', 3, '2025-10-15'],
    ['2028-02-29', 12, '2027-02-28'],
  ])('%s less %i months is %s', (date, n, result) => expect(monthsBefore(date, n)).toBe(result))

  it.each([
    ['2028-02-29', true],
    ['2026-02-29', false],
    ['2026-13-01', false],
    ['2026-1-01', false],
    ['__proto__', false],
  ])('isDate(%s) is %s', (s, ok) => expect(isDate(s)).toBe(ok))
})
