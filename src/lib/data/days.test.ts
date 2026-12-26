// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

import { describe, expect, it } from 'vitest'
import { emptyDoc } from '../cycle/types.ts'
import { updateDay } from './days.ts'

describe('updateDay', () => {
  it('merges a patch into the day', () => {
    const doc = emptyDoc()
    updateDay(doc, '2026-12-01', { flow: 'none', moods: ['calm'] })
    updateDay(doc, '2026-12-01', { energy: 3 })
    expect(doc.days['2026-12-01']).toEqual({ flow: 'none', moods: ['calm'], energy: 3 })
  })

  it('leaves out what was cleared', () => {
    const doc = emptyDoc()
    updateDay(doc, '2026-12-01', { flow: 'light', moods: ['calm'], note: 'x', unprotectedSex: true })
    updateDay(doc, '2026-12-01', { moods: [], note: '  \n', unprotectedSex: undefined })
    expect(doc.days['2026-12-01']).toEqual({ flow: 'light' })
  })

  it('removes an entry when nothing is left in it', () => {
    const doc = emptyDoc()
    updateDay(doc, '2026-12-01', { energy: 2 })
    updateDay(doc, '2026-12-01', { energy: undefined })
    updateDay(doc, '2026-12-02', { symptoms: [] })
    expect(doc.days).toEqual({})
  })
})
