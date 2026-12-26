// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { load, wipe } from './db.ts'
import { createDraft } from './draft.svelte.ts'
import { createStore } from './store.svelte.ts'

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'], now: new Date(2026, 11, 9, 12) })
  await load().catch(() => {})
  await wipe()
})
afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

const full = () =>
  vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(() => {
    throw new DOMException('full', 'QuotaExceededError')
  })
const stored = async () => (await load())?.days['2026-12-08']

describe('the draft of a day', () => {
  it('stores a note typed just before leaving, without waiting for the pause', async () => {
    const draft = createDraft('2026-12-08', createStore().save)
    draft.type('long day')
    expect(await draft.flush()).toBe(true)
    expect(await stored()).toEqual({ note: 'long day' })
  })

  it('stores a note after a short pause', async () => {
    const save = vi.fn(createStore().save)
    const draft = createDraft('2026-12-08', save)
    draft.type('a')
    draft.type('ab')
    expect(save).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(600)
    await vi.waitFor(async () => expect(await stored()).toEqual({ note: 'ab' }))
    expect(save).toHaveBeenCalledTimes(1)
  })

  it('stores quick taps in order and says saved only afterwards', async () => {
    const draft = createDraft('2026-12-08', createStore().save)
    const first = draft.set({ moods: ['calm'] })
    const second = draft.set({ moods: [...draft.pending.moods!, 'happy'] })
    expect(draft.saved).toBe(false)
    await Promise.all([first, second])
    expect(await stored()).toEqual({ moods: ['calm', 'happy'] })
    expect([draft.saved, draft.unsaved]).toEqual([true, false])
  })

  it('keeps what was not stored, and stores it with the next change', async () => {
    const draft = createDraft('2026-12-08', createStore().save)
    const spy = full()
    expect(await draft.set({ flow: 'light' })).toBe(false)
    expect([draft.failed, draft.saved, draft.unsaved, draft.pending.flow]).toEqual([true, false, true, 'light'])
    spy.mockRestore()
    await draft.set({ energy: 2 })
    expect(await stored()).toEqual({ flow: 'light', energy: 2 })
    expect([draft.failed, draft.saved, draft.unsaved]).toEqual([false, true, false])
  })
})
