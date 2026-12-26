// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

import 'fake-indexeddb/auto'
import { openDB } from 'idb'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { emptyDoc } from '../cycle/types.ts'
import { copyBeforeUpdate, DB_NAME, edit, load, meta, replaceDoc, undoReplace, wipe } from './db.ts'
import { migrations, NewerDataError, VERSION } from './migrate.ts'

const note = (date: string, text: string) => edit((d) => void (d.days[date] = { note: text }))
// Past the app's own checks, as another version of the app would.
const raw = async () => openDB(DB_NAME, 1)
const put = async (value: unknown) => {
  const db = await raw()
  await db.put('doc', value, 'current')
  db.close()
}
const get = async (key: string) => {
  const db = await raw()
  const value = await db.get('doc', key)
  db.close()
  return value
}

beforeEach(async () => {
  await load().catch(() => {}) // creates the stores
  await wipe()
})
afterEach(() => {
  vi.restoreAllMocks()
  delete migrations[0]
})

describe('edit', () => {
  it('starts from nothing', async () => {
    expect(await load()).toBeNull()
  })

  it('keeps both of two edits made at once', async () => {
    await Promise.all([note('2026-12-01', 'a'), note('2026-12-02', 'b')])
    expect(Object.keys((await load())!.days)).toEqual(['2026-12-01', '2026-12-02'])
  })

  it('rejects a write that fails and leaves the stored document alone', async () => {
    await note('2026-12-01', 'a')
    const original = IDBObjectStore.prototype.put
    vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(function (this: IDBObjectStore, ...args) {
      const request = original.apply(this, args)
      this.transaction.abort()
      return request
    })
    await expect(note('2026-12-02', 'b')).rejects.toThrow()
    vi.restoreAllMocks()
    expect(Object.keys((await load())!.days)).toEqual(['2026-12-01'])
  })

  it('refuses an invalid change and a change that throws', async () => {
    await note('2026-12-01', 'a')
    await expect(edit((d) => void d.periods.push({ start: '2026-02-30' }))).rejects.toThrow()
    await expect(
      edit((d) => {
        d.days = {}
        throw new Error('half way')
      }),
    ).rejects.toThrow('half way')
    expect((await load())!.days).toEqual({ '2026-12-01': { note: 'a' } })
  })

  it('refuses a new period date after today, but not one already stored', async () => {
    const add = (start: string, end?: string) => edit((d) => void d.periods.push({ start, end }), '2026-12-09')
    await expect(add('2026-12-10')).rejects.toThrow('after today')
    await expect(add('2026-12-08', '2026-12-10')).rejects.toThrow('after today')
    await put({ ...emptyDoc(), periods: [{ start: '2026-12-20' }] }) // the phone's clock went back
    await add('2026-12-01', '2026-12-05')
    expect((await load())!.periods).toHaveLength(2)
  })

  it('refuses an async change, whether it succeeds or fails', async () => {
    await expect(edit(async (d) => void (d.days['2026-12-01'] = { note: 'a' }))).rejects.toThrow('wait')
    await expect(edit(async () => Promise.reject(new Error('later')))).rejects.toThrow('wait')
    expect(await load()).toBeNull()
  })

  it('refuses a new day entry after today, but not one already stored', async () => {
    const add = (date: string) => edit((d) => void (d.days[date] = { energy: 3 }), '2026-12-09')
    await expect(add('2026-12-10')).rejects.toThrow('after today')
    await put({ ...emptyDoc(), days: { '2026-12-20': { energy: 1 } } }) // the phone's clock went back
    await add('2026-12-20')
    await add('2026-12-09')
    await expect(add('2026-12-21')).rejects.toThrow('after today')
    expect(Object.keys((await load())!.days).sort()).toEqual(['2026-12-09', '2026-12-20'])
  })

  it('drops cleared fields, empty lists and empty days', async () => {
    await edit((d) => {
      d.periods.push({ start: '2026-12-01', end: undefined })
      d.days['2026-12-01'] = { moods: [], note: '', energy: 2, flow: undefined }
      d.days['2026-12-02'] = { symptoms: [], unprotectedSex: undefined }
    })
    const doc = (await load())!
    expect(doc.periods[0]).toStrictEqual({ start: '2026-12-01' })
    expect(doc.days).toStrictEqual({ '2026-12-01': { energy: 2 } })
  })
})

describe('a dead connection', () => {
  // Closed by the browser with no `close` event: the next transaction throws.
  const kill = () => {
    const original = IDBDatabase.prototype.transaction
    return vi.spyOn(IDBDatabase.prototype, 'transaction').mockImplementationOnce(function (this: IDBDatabase, ...args) {
      this.close()
      return original.apply(this, args)
    })
  }

  it('is reopened by a write, a load and a meta read', async () => {
    await note('2026-12-01', 'a')
    kill()
    await note('2026-12-02', 'b')
    kill()
    expect(Object.keys((await load())!.days)).toEqual(['2026-12-01', '2026-12-02'])
    await meta.set('k', 1)
    kill()
    expect(await meta.get('k')).toBe(1)
  })

  it('is reopened only once', async () => {
    const spy = vi.spyOn(IDBDatabase.prototype, 'transaction').mockImplementation(() => {
      throw new DOMException('lost', 'UnknownError')
    })
    await expect(note('2026-12-01', 'a')).rejects.toThrow('lost')
    expect(spy).toHaveBeenCalledTimes(2)
  })

  it('writes with strict durability', async () => {
    const spy = vi.spyOn(IDBDatabase.prototype, 'transaction')
    await note('2026-12-01', 'a')
    expect(spy.mock.calls[0]![2]).toEqual({ durability: 'strict' })
  })

  it('steps aside for a newer version of the database', async () => {
    await load()
    const newer = await openDB(DB_NAME, 2, { blocked: () => expect.unreachable('left open') })
    await expect(load()).rejects.toThrow(NewerDataError)
    newer.close()
    await new Promise((done) => (indexedDB.deleteDatabase(DB_NAME).onsuccess = done))
  })
})

describe('other versions', () => {
  it('refuses newer data and does not touch it', async () => {
    const newer = { version: VERSION + 1, something: 'new' }
    await put(newer)
    await expect(load()).rejects.toThrow(NewerDataError)
    await expect(note('2026-12-01', 'a')).rejects.toThrow(NewerDataError)
    await expect(replaceDoc(emptyDoc())).rejects.toThrow(NewerDataError)
    expect(await get('current')).toEqual(newer)
  })

  it('keeps a copy of the old document before migrating', async () => {
    const old = { ...emptyDoc(), version: 0 }
    migrations[0] = (d) => Object.assign(d as object, { version: 1 })
    await put(old)
    expect((await load())!.version).toBe(VERSION)
    expect(await get('beforeMigration0')).toEqual(old)
    expect(await get('current')).toEqual(emptyDoc())
  })

  it('leaves the old document when a migration fails', async () => {
    const old = { ...emptyDoc(), version: 0 }
    migrations[0] = () => ({ version: 1 })
    await put(old)
    await expect(load()).rejects.toThrow()
    expect(await get('current')).toEqual(old)
  })

  it('does not undo over newer data', async () => {
    await note('2026-12-01', 'a')
    await replaceDoc(emptyDoc())
    const newer = { version: VERSION + 1, something: 'new' }
    await put(newer)
    await expect(undoReplace()).rejects.toThrow(NewerDataError)
    expect(await get('current')).toEqual(newer)
  })

  it('keeps a copy when undoing to an older document', async () => {
    const old = { ...emptyDoc(), version: 0 }
    migrations[0] = (d) => Object.assign(d as object, { version: 1 })
    await put(old)
    await replaceDoc(emptyDoc())
    await undoReplace()
    expect(await get('beforeMigration0')).toEqual(old)
    expect(await get('current')).toEqual(emptyDoc())
  })

  it('refuses what is not a document', async () => {
    await put({ periods: [] })
    await expect(load()).rejects.toThrow()
    await expect(note('2026-12-01', 'a')).rejects.toThrow()
    expect(await get('current')).toEqual({ periods: [] })
  })
})

describe('replace, undo, wipe', () => {
  it('keeps one copy from before the last update, and a wipe takes it', async () => {
    await copyBeforeUpdate()
    expect(await get('beforeUpdate')).toBeUndefined()
    await note('2026-12-01', 'a')
    await copyBeforeUpdate()
    await note('2026-12-02', 'b')
    await copyBeforeUpdate()
    expect(Object.keys(((await get('beforeUpdate')) as { days: object }).days)).toHaveLength(2)
    await wipe()
    expect(await get('beforeUpdate')).toBeUndefined()
  })

  it('gives the first document back, and the second one after that', async () => {
    await note('2026-12-01', 'first')
    const first = await load()
    const second = { ...emptyDoc(), days: { '2026-12-02': { note: 'second' } } }
    await replaceDoc(second)
    expect(await load()).toEqual(second)
    await undoReplace()
    expect(await load()).toEqual(first)
    await undoReplace()
    expect(await load()).toEqual(second)
  })

  it('refuses an invalid replacement and an undo with nothing to undo', async () => {
    await note('2026-12-01', 'a')
    await expect(replaceDoc({ ...emptyDoc(), periods: [{ start: 'x' }] })).rejects.toThrow()
    await expect(undoReplace()).rejects.toThrow()
    expect((await load())!.days['2026-12-01']).toEqual({ note: 'a' })
  })

  it('wipes everything', async () => {
    await note('2026-12-01', 'a')
    await replaceDoc(emptyDoc())
    await meta.set('k', 1)
    expect(await meta.get('k')).toBe(1)
    await wipe()
    expect(await load()).toBeNull()
    expect(await meta.get('k')).toBeUndefined()
    await expect(undoReplace()).rejects.toThrow()
  })
})

describe('a tab that was open before a wipe', () => {
  it('writes nothing back, while the app opened afterwards works', async () => {
    vi.resetModules()
    const stale = await import('./db.ts')
    await stale.edit((d) => void (d.days['2026-12-01'] = { note: 'old' }))
    await wipe()
    await expect(stale.edit((d) => void (d.days['2026-12-01'] = { note: 'old' }))).rejects.toThrow('wiped')
    await expect(stale.replaceDoc(emptyDoc())).rejects.toThrow('wiped')
    await expect(stale.undoReplace()).rejects.toThrow('wiped')
    await stale.load()
    await expect(stale.edit(() => {})).rejects.toThrow('wiped')
    expect(await load()).toBeNull()
    vi.resetModules()
    const next = await import('./db.ts')
    await next.load()
    await next.edit((d) => void (d.days['2026-12-02'] = { note: 'new' }))
    expect(Object.keys((await load())!.days)).toEqual(['2026-12-02'])
  })
})
