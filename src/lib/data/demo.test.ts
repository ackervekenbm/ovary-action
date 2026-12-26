// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

import { describe, expect, it } from 'vitest'
import { demoStarts } from '../cycle/fixtures.ts'
import { docSchema } from '../cycle/types.ts'
import { demoDoc } from './demo.ts'

describe('demoDoc', () => {
  it('is a valid made-up document with the demo starts', () => {
    const doc = docSchema.parse(demoDoc())
    expect(doc.periods.map((p) => p.start)).toEqual(demoStarts)
    expect(Object.keys(doc.days).every((d) => d >= '2026-09-09' && d <= '2026-12-09')).toBe(true)
    expect(Object.values(doc.days).filter((d) => d.unprotectedSex)).toHaveLength(1)
    expect(Object.values(doc.days).filter((d) => d.note).length).toBeGreaterThan(1)
  })
})
