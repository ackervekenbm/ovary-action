// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

import { describe, expect, it } from 'vitest'
import { analyse, dayInfo } from './cycle/analyse.ts'
import { demo } from './cycle/fixtures.ts'
import { curvePosition, OVULATION } from './hormones.ts'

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
