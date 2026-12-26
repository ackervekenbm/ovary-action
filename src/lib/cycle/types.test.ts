// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

import { describe, expect, it } from 'vitest'
import { demo } from './fixtures.ts'
import { docSchema, emptyDoc } from './types.ts'
import { VERSION } from '../data/migrate.ts'

describe('docSchema', () => {
  it('accepts the empty and the demo document unchanged', () => {
    expect(docSchema.parse(emptyDoc())).toEqual(emptyDoc())
    expect(docSchema.parse(demo())).toEqual(demo())
    expect(emptyDoc().settings).toEqual({ theme: 'watercolour', weekStart: 0, showFertile: true, showPossible: true, showSex: false })
  })

  it.each<[string, object]>([
    ['a newer version', { version: VERSION + 1 }],
    ['an unknown key, rather than dropping it', { extra: 1 }],
    ['a date that does not exist', { periods: [{ start: '2026-02-30' }] }],
    ['an end before the start', { periods: [{ start: '2026-02-03', end: '2026-02-02' }] }],
    ['a pause ending before it starts', { pauses: [{ from: '2026-02-03', to: '2026-02-02', reason: 'none' }] }],
    ['a day key that is not a date', { days: { yesterday: {} } }],
    ['a translated word as a code', { days: { '2026-02-03': { flow: 'heavy flow' } } }],
  ])('refuses %s', (_, change) => {
    expect(docSchema.safeParse({ ...emptyDoc(), ...change }).success).toBe(false)
  })
})
