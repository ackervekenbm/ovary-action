// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

import { describe, expect, it } from 'vitest'
import { analyse } from './analyse.ts'
import { docOf, period } from './fixtures.ts'
import { prompts } from './prompts.ts'
import type { Period } from './types.ts'

const ask = (periods: Period[]) => {
  const doc = docOf(periods)
  return prompts(doc, analyse(doc, '2026-12-09'))
}

describe('prompts', () => {
  it('asks about starts under 15 days apart', () => {
    expect(ask([period('2026-11-01'), period('2026-11-13')])).toEqual([{ kind: 'tooClose', start: '2026-11-13' }])
    expect(ask([period('2026-11-01'), period('2026-11-16')])).toEqual([])
  })

  it('asks about overlapping periods once', () => {
    expect(ask([period('2026-11-01'), period('2026-11-05')])).toEqual([{ kind: 'overlap', start: '2026-11-05' }])
  })

  it('puts a missing end first and discards nothing', () => {
    const early = [period('2026-08-05'), period('2026-09-02'), period('2026-10-01')]
    const periods = [...early, period('2026-10-05'), { start: '2026-12-01' }]
    expect(ask(periods).map((p) => p.kind)).toEqual(['periodEnd', 'overlap', 'missedEntry'])
  })

  it('does not ask for an end while the period can still be running', () => {
    expect(ask([{ start: '2026-12-05' }])).toEqual([])
    expect(ask([{ start: '2026-12-04' }])).toEqual([{ kind: 'periodEnd', start: '2026-12-04' }])
  })
})
