// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

import { describe, expect, it } from 'vitest'
import { analyse, dayInfo } from './cycle/analyse.ts'
import { addDays } from './cycle/dates.ts'
import { demo, docOf, fromLengths } from './cycle/fixtures.ts'
import { curvePosition, fertileBand, OVULATION } from './hormones.ts'

const at = (date: string, today = date) => {
  const a = analyse(demo(), today)
  return curvePosition(dayInfo(a, date), a)
}

describe('curvePosition', () => {
  // Demo: the running cycle began on 27 November; the usual one is 28 days, so ovulation is day 14.
  it('runs from 0 on day 1 to 1, with the estimated ovulation day at its place', () => {
    expect(at('2026-11-27')).toBe(0)
    expect(at('2026-12-10')).toBe(OVULATION) // day 14
    expect(at('2026-12-09')).toBeCloseTo((12 / 13) * OVULATION) // day 13
    expect(at('2026-12-25')).toBe(1) // day 29
  })

  it('anchors a finished cycle on its own length', () => {
    // 3 August to 1 September: 30 days, so ovulation is day 16.
    expect(at('2026-08-18', '2026-12-09')).toBe(OVULATION)
  })

  it('is null without a phase, also when overdue', () => {
    expect(at('2026-12-30')).toBeNull()
    expect(at('2026-07-01', '2026-12-09')).toBeNull()
  })
})

describe('fertileBand', () => {
  // Irregular: the possible days reach well past the median cycle of 23 days.
  const irregular = docOf(fromLengths([23, 40, 23, 23], '2026-07-01'))

  it.each([
    ['demo', demo(), '2026-12-09'],
    ['demo, late', demo(), '2026-12-30'],
    ['irregular', irregular, '2026-10-20'],
  ])('holds exactly the days with a possible or higher chance (%s)', (_, doc, today) => {
    const a = analyse(doc, today)
    let inside = 0
    for (let date = '2026-07-01'; date < '2027-03-01'; date = addDays(date, 1)) {
      const info = dayInfo(a, date)
      const at = curvePosition(info, a)
      const band = fertileBand(info)
      const within = at !== null && !!band && at >= band[0] && at <= band[1]
      expect(within, date).toBe(info.chance === 'higher' || info.chance === 'possible')
      if (within) inside++
    }
    expect(inside).toBeGreaterThan(20)
  })
})
