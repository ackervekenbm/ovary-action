// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

import 'fake-indexeddb/auto'
import { setMaxListeners } from 'node:events'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { emptyDoc } from '../cycle/types.ts'
import { channel, load, meta, wipe } from './db.ts'
import { createStore } from './store.svelte.ts'
import { VERSION } from './migrate.ts'

const persist = vi.fn(async () => true)
// Every store made here listens on the one channel; an app has one.
setMaxListeners(50, channel)

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 11, 9, 12) })
  vi.stubGlobal('navigator', { storage: { persist } })
  persist.mockClear()
  await load().catch(() => {}) // creates the stores
  await wipe()
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

const ready = async () => {
  const store = createStore()
  await vi.waitFor(() => expect(store.ready).toBe(true))
  return store
}

describe('store', () => {
  it('saves, then shows it and recalculates', async () => {
    const app = await ready()
    expect([app.today, app.selected]).toEqual(['2026-12-09', '2026-12-09'])
    expect(app.analysis.state.kind).toBe('empty')
    expect(await app.save((d) => void d.periods.push({ start: '2026-12-08' }))).toBe(true)
    expect(app.doc.periods).toHaveLength(1)
    expect(app.analysis.state.kind).toBe('period')
    expect(app.saveError).toBeNull()
  })

  it('says when a save failed, keeps the document, and recovers', async () => {
    const app = await ready()
    const full = vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError')
    })
    expect(await app.save((d) => void (d.days['2026-12-01'] = { note: 'a' }))).toBe(false)
    expect(app.saveError?.name).toBe('QuotaExceededError')
    expect(app.doc.days).toEqual({})
    full.mockRestore()
    expect(await load()).toBeNull()
    expect(await app.save((d) => void (d.days['2026-12-01'] = { note: 'a' }))).toBe(true)
    expect(app.saveError).toBeNull()
  })

  // Another tab is another copy of the modules, with its own channel.
  const otherTab = async () => {
    vi.resetModules()
    const [{ createStore }, db] = await Promise.all([import('./store.svelte.ts'), import('./db.ts')])
    const store = createStore()
    await vi.waitFor(() => expect(store.ready).toBe(true))
    return { store, db }
  }

  it('follows another tab and never wipes its edit', async () => {
    const one = await ready()
    const { store: two, db } = await otherTab()
    await Promise.all([
      one.save((d) => void (d.days['2026-12-01'] = { note: 'one' })),
      two.save((d) => void (d.days['2026-12-02'] = { note: 'two' })),
    ])
    const both = ['2026-12-01', '2026-12-02']
    await vi.waitFor(() => expect(Object.keys(one.doc.days)).toEqual(both))
    await vi.waitFor(() => expect(Object.keys(two.doc.days)).toEqual(both))
    await db.replaceDoc(emptyDoc())
    await vi.waitFor(() => expect(one.doc.days).toEqual({}))
  })

  it('reads once for its own save, and takes one from another tab', async () => {
    // A channel name of its own, so that the stores of earlier tests do not read too.
    const Channel = BroadcastChannel
    vi.stubGlobal(
      'BroadcastChannel',
      class extends Channel {
        constructor(name: string) {
          super(`${name} alone`)
        }
      },
    )
    const { store: app } = await otherTab()
    const get = vi.spyOn(IDBObjectStore.prototype, 'get')
    const reads = () => get.mock.calls.filter(([key]) => key === 'current').length
    expect(await app.save((d) => void (d.days['2026-12-01'] = { note: 'mine' }))).toBe(true)
    // Time for a message to itself to arrive and be read.
    await new Promise((done) => setTimeout(done, 50))
    expect(reads()).toBe(1)
    const { db } = await otherTab()
    await db.edit((d) => void (d.days['2026-12-02'] = { note: 'theirs' }))
    await vi.waitFor(() => expect(Object.keys(app.doc.days)).toEqual(['2026-12-01', '2026-12-02']))
  })

  it('reports data it cannot read instead of becoming ready', async () => {
    const { openDB } = await import('idb')
    const db = await openDB('ovary-action', 1)
    await db.put('doc', { version: VERSION + 1 }, 'current')
    db.close()
    const app = createStore()
    await vi.waitFor(() => expect(app.loadError?.name).toBe('NewerDataError'))
    expect(app.ready).toBe(false)
  })

  it('drops a passing read error once a save works, but not one about the document itself', async () => {
    const app = await ready()
    vi.spyOn(IDBObjectStore.prototype, 'get').mockImplementationOnce(() => {
      throw new DOMException('gone', 'UnknownError')
    })
    await app.reload()
    expect(app.loadError?.name).toBe('UnknownError')
    expect(await app.save((d) => void (d.days['2026-12-01'] = { energy: 3 }))).toBe(true)
    expect(app.loadError).toBeNull()

    const { openDB } = await import('idb')
    const db = await openDB('ovary-action', 1)
    await db.put('doc', { version: VERSION + 1 }, 'current')
    db.close()
    await app.reload()
    expect(await app.save((d) => void (d.days['2026-12-02'] = { energy: 3 }))).toBe(false)
    expect(app.loadError?.name).toBe('NewerDataError')
    await vi.waitFor(async () => expect(await meta.get('persistentStorage')).toBe(true))
  })

  it('asks once when two first saves come quickly', async () => {
    const app = await ready()
    await Promise.all([1, 2].map((n) => app.save((d) => void (d.days[`2026-12-0${n}`] = { energy: 3 }))))
    await vi.waitFor(async () => expect(await meta.get('persistentStorage')).toBe(true))
    expect(persist).toHaveBeenCalledTimes(1)
  })

  it('saves after the connection was closed without an event', async () => {
    const app = await ready()
    const original = IDBDatabase.prototype.transaction
    vi.spyOn(IDBDatabase.prototype, 'transaction').mockImplementationOnce(function (this: IDBDatabase, ...args) {
      this.close()
      return original.apply(this, args)
    })
    expect(await app.save((d) => void (d.days['2026-12-01'] = { energy: 3 }))).toBe(true)
    expect(app.saveError).toBeNull()
    // Let the question finish inside this test.
    await vi.waitFor(async () => expect(await meta.get('persistentStorage')).toBe(true))
  })

  it('asks for persistent storage once, after the first entry', async () => {
    const app = await ready()
    await app.save((d) => void (d.settings.weekStart = 1))
    expect(persist).not.toHaveBeenCalled()
    await app.save((d) => void (d.days['2026-12-01'] = { energy: 3 }))
    await vi.waitFor(async () => expect(await meta.get('persistentStorage')).toBe(true))
    await app.save((d) => void (d.days['2026-12-02'] = { energy: 3 }))
    expect(persist).toHaveBeenCalledTimes(1)
  })

  it('asks again at the next opening after a refusal', async () => {
    persist.mockResolvedValueOnce(false)
    const app = await ready()
    await app.save((d) => void (d.days['2026-12-01'] = { energy: 3 }))
    await vi.waitFor(async () => expect(await meta.get('persistentStorage')).toBe(false))
    await app.save((d) => void (d.days['2026-12-02'] = { energy: 3 }))
    expect(persist).toHaveBeenCalledTimes(1)
    const next = await ready()
    await next.save((d) => void (d.days['2026-12-03'] = { energy: 3 }))
    await vi.waitFor(async () => expect(await meta.get('persistentStorage')).toBe(true))
  })

  it('moves today on at midnight, and the selected day with it', async () => {
    const app = await ready()
    vi.useFakeTimers({ now: new Date(2026, 11, 9, 23, 59) })
    const late = createStore()
    await vi.advanceTimersByTimeAsync(2 * 60_000)
    expect([late.today, late.selected]).toEqual(['2026-12-10', '2026-12-10'])
    await vi.advanceTimersByTimeAsync(24 * 3600_000)
    expect(late.today).toBe('2026-12-11')
    expect(app.today).toBe('2026-12-09')
  })

  it('looks again when the page is shown, and leaves a picked day', async () => {
    const page = Object.assign(new EventTarget(), { visibilityState: 'visible' })
    vi.stubGlobal('document', page)
    const app = await ready()
    app.selected = '2026-12-01'
    vi.setSystemTime(new Date(2026, 11, 12, 8))
    page.dispatchEvent(new Event('visibilitychange'))
    expect([app.today, app.selected]).toEqual(['2026-12-12', '2026-12-01'])
  })
})
