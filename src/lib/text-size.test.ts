// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

import { describe, expect, it, vi } from 'vitest'
import { followTextSize, rootSize } from './text-size.ts'

describe('rootSize', () => {
  it('leaves the approved 16 px at the iPhone default of 17', () => expect(rootSize(17)).toBe(16))
  it('grows with larger text', () => expect(rootSize(21.25)).toBe(20))
  it('never shrinks, so targets stay 44 px', () => expect(rootSize(14)).toBe(16))
  it('stops at twice the approved size', () => expect(rootSize(53)).toBe(32))
  it('ignores a size it cannot read', () => {
    expect(rootSize(NaN)).toBe(16)
    expect(rootSize(0)).toBe(16)
  })
})

describe('followTextSize', () => {
  const phone = (measured: string, supported = true) => {
    const root = { style: { fontSize: '' } }
    const probe = { style: {}, remove: vi.fn() }
    vi.stubGlobal('CSS', { supports: () => supported })
    vi.stubGlobal('document', { documentElement: root, body: { append: vi.fn() }, createElement: vi.fn(() => probe) })
    vi.stubGlobal('getComputedStyle', () => ({ fontSize: measured }))
    return { root, probe }
  }

  it('sets the root size, and takes it away again at the default', () => {
    const { root, probe } = phone('23px')
    followTextSize()
    expect(root.style.fontSize).toBe(`${rootSize(23)}px`)
    expect(probe.remove).toHaveBeenCalled()
    phone('17px')
    vi.stubGlobal('document', { ...document, documentElement: root })
    followTextSize()
    expect(root.style.fontSize).toBe('')
  })

  it('touches nothing where the font is not supported', () => {
    phone('23px', false)
    followTextSize()
    expect(document.createElement).not.toHaveBeenCalled()
  })

  it('never throws', () => {
    phone('23px')
    vi.stubGlobal('getComputedStyle', () => {
      throw new Error('no style')
    })
    expect(followTextSize).not.toThrow()
  })
})
