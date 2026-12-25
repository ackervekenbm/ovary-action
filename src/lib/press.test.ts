// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { once } from './press.ts'

beforeEach(() => void vi.useFakeTimers())
afterEach(async () => {
  await vi.runAllTimersAsync()
  vi.useRealTimers()
})

describe('once', () => {
  it('ignores presses while saving and for half a second after a change', async () => {
    const change = vi.fn(async () => true)
    await Promise.all([once(change), once(change)])
    await vi.advanceTimersByTimeAsync(400)
    await once(change)
    expect(change).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(100)
    await once(change)
    expect(change).toHaveBeenCalledTimes(2)
  })

  it('takes the next press at once when nothing changed', async () => {
    const change = vi.fn(async () => false)
    await once(change)
    await once(change)
    await expect(once(() => Promise.reject(new Error('no')))).rejects.toThrow('no')
    await once(change)
    expect(change).toHaveBeenCalledTimes(3)
  })

  it('lets Undo through during the wait, but only once at a time and without ending the wait', async () => {
    const other = vi.fn(async () => true)
    const undo = vi.fn(async () => true)
    await once(other)
    await Promise.all([once(undo, true), once(undo, true)])
    expect(undo).toHaveBeenCalledTimes(1)
    await once(async () => false, true)
    await once(other)
    expect(other).toHaveBeenCalledTimes(1)
  })
})
