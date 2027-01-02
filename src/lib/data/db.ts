// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

// The user's data in IndexedDB: one document, and a few things about the app. Every write is one
// transaction, so it happens completely or not at all.
import { openDB, type DBSchema, type IDBPDatabase, type IDBPTransaction } from 'idb'
import { today as localToday } from '../cycle/dates.ts'
import { docSchema, emptyDoc, type Doc } from '../cycle/types.ts'
import { migrate, NewerDataError, VERSION, versionOf } from './migrate.ts'

export const DB_NAME = 'ovary-action'
// Posted after every write of the document.
const CHANNEL = 'ovary-action'

// `doc` holds 'current', 'previous' (before a replace), 'beforeUpdate' and 'beforeMigration<n>'.
interface Schema extends DBSchema {
  doc: { key: string; value: unknown }
  meta: { key: string; value: unknown }
}
type Tx = IDBPTransaction<Schema, ('doc' | 'meta')[], 'readwrite'>

let connection: Promise<IDBPDatabase<Schema>> | undefined
const forget = () => (connection = undefined)

function open() {
  return (connection ??= openDB<Schema>(DB_NAME, 1, {
    upgrade(db) {
      db.createObjectStore('doc')
      db.createObjectStore('meta')
    },
    // A newer app in another tab wants to upgrade: step aside.
    blocking(_current, _blocked, event) {
      ;(event.target as IDBDatabase).close()
      forget()
    },
    terminated: forget,
  }).catch((e: unknown) => {
    forget()
    throw (e as Error).name === 'VersionError' ? new NewerDataError() : e
  }))
}

// Says when the document was written. Listen on this object, or a tab hears itself.
export const channel = new BroadcastChannel(CHANNEL)

// The browser can drop a connection without saying so, which shows when a transaction will not start.
// Nothing has been written at that point, so it is safe to reconnect, once.
async function begin<Mode extends 'readonly' | 'readwrite'>(mode: Mode) {
  for (let retried = false; ; retried = true) {
    const opening = open()
    const db = await opening
    try {
      // `strict`: "saved" means on the disk, not in a buffer.
      return db.transaction(['doc', 'meta'], mode, { durability: 'strict' })
    } catch (e) {
      if (retried) throw e
      if (connection === opening) forget()
      db.close()
    }
  }
}

export class WipedError extends Error {
  override name = 'WipedError'
  constructor() {
    super('everything was wiped since this tab was opened')
  }
}

// How often the phone had been wiped when this tab first looked. A tab from before a wipe still holds the
// old entries, so it may write nothing until it is loaded again.
let seen: number | undefined
async function wipes(tx: IDBPTransaction<Schema, ('doc' | 'meta')[], 'readonly' | 'readwrite'>) {
  const now = ((await tx.objectStore('meta').get('wipes')) as number | undefined) ?? 0
  seen ??= now
  return now
}
async function refuseWiped(tx: Tx): Promise<void> {
  if ((await wipes(tx)) !== seen) throw new WipedError()
}

async function write<T>(work: (tx: Tx) => Promise<T>): Promise<T> {
  const tx = await begin('readwrite')
  try {
    const result = await work(tx)
    await tx.done
    return result
  } catch (e) {
    tx.done.catch(() => {})
    try {
      tx.abort()
    } catch {
      // It has already failed or finished.
    }
    throw e
  }
}

async function writeDoc<T>(work: (tx: Tx) => Promise<T>): Promise<T> {
  const result = await write(work)
  channel.postMessage('changed')
  return result
}

// Data from a newer app is never written over.
function refuseNewer(doc: unknown): void {
  if (Number((doc as { version?: unknown } | undefined)?.version) > VERSION) throw new NewerDataError()
}

// The stored document in today's shape. An older one is copied first, in the same transaction.
async function upgrade(tx: Tx): Promise<Doc | undefined> {
  const store = tx.objectStore('doc')
  const raw = await store.get('current')
  if (raw === undefined) return undefined
  const version = versionOf(raw)
  if (version === VERSION) return migrate(raw)
  await store.put(raw, `beforeMigration${version}`)
  const doc = migrate(raw)
  await store.put(doc, 'current')
  return doc
}

export async function load(): Promise<Doc | null> {
  const tx = await begin('readonly')
  await wipes(tx)
  const raw = await tx.objectStore('doc').get('current')
  if (raw === undefined) return null
  return versionOf(raw) === VERSION ? migrate(raw) : ((await write(upgrade)) ?? null)
}

// Cleared fields are left out, not stored as undefined; so are empty lists, notes and days.
function tidy(doc: Doc): void {
  const drop = (item: object, empty: (value: unknown) => boolean) => {
    for (const [key, value] of Object.entries(item))
      if (empty(value)) delete (item as Record<string, unknown>)[key]
  }
  for (const item of [...doc.periods, ...doc.pauses, doc.settings]) drop(item, (v) => v === undefined)
  for (const [date, day] of Object.entries(doc.days)) {
    drop(day, (v) => v === undefined || v === '' || (Array.isArray(v) && !v.length))
    if (!Object.keys(day).length) delete doc.days[date]
  }
}

export const datesAfter = (doc: Doc, today: string): string[] => [
  ...doc.periods.flatMap((p) => [p.start, p.end, p.runningOn]).filter((d): d is string => !!d && d > today),
  ...Object.keys(doc.days)
    .filter((d) => d > today)
    .map((d) => `day ${d}`),
]

// Read, change, check and write in one go, so an edit made elsewhere is never lost. `change` must not wait.
export const edit = (change: (doc: Doc) => void, today = localToday()): Promise<Doc> =>
  writeDoc(async (tx) => {
    await refuseWiped(tx)
    const doc = (await upgrade(tx)) ?? emptyDoc()
    // Ones already stored stay: a clock set back must not block every later edit.
    const known = datesAfter(doc, today)
    const result = change(doc) as unknown
    if (typeof (result as PromiseLike<unknown> | undefined)?.then === 'function') {
      ;(result as PromiseLike<unknown>).then(undefined, () => {}) // the error below is the one to report
      throw new Error('the change must not wait')
    }
    tidy(doc)
    const next = docSchema.parse(doc)
    if (datesAfter(next, today).some((d) => !known.includes(d))) throw new Error('a date is after today')
    await tx.objectStore('doc').put(next, 'current')
    return next
  })

export const replaceDoc = (doc: Doc): Promise<void> =>
  writeDoc(async (tx) => {
    await refuseWiped(tx)
    const next = docSchema.parse(doc)
    const store = tx.objectStore('doc')
    const old = await store.get('current')
    refuseNewer(old) // damaged data may be replaced, newer data may not
    if (old === undefined) await store.delete('previous')
    else await store.put(old, 'previous')
    await store.put(next, 'current')
  })

// Swaps the two, so undoing loses nothing either. `entries` go into meta with it: undefined removes.
export const undoReplace = (entries: Record<string, unknown> = {}): Promise<void> =>
  writeDoc(async (tx) => {
    await refuseWiped(tx)
    const store = tx.objectStore('doc')
    const current = await store.get('current')
    const previous = await store.get('previous')
    if (previous === undefined) throw new Error('nothing to undo')
    refuseNewer(current)
    const version = versionOf(previous)
    if (version < VERSION) await store.put(previous, `beforeMigration${version}`)
    await store.put(migrate(previous), 'current')
    await store.put(current, 'previous')
    await putAll(tx, entries)
  })

// As stored, whatever its shape: the version about to be left wrote it.
export const copyBeforeUpdate = (): Promise<void> =>
  write(async (tx) => {
    await refuseWiped(tx)
    const store = tx.objectStore('doc')
    const current = await store.get('current')
    if (current !== undefined) await store.put(current, 'beforeUpdate')
  })

async function putAll(tx: Tx, entries: Record<string, unknown>): Promise<void> {
  const store = tx.objectStore('meta')
  for (const [key, value] of Object.entries(entries))
    await (value === undefined ? store.delete(key) : store.put(value, key))
}

// Everything goes, and `keep` is stored in meta in the same transaction: all of it or nothing.
export async function wipe(keep: Record<string, unknown> = {}): Promise<void> {
  seen = await writeDoc(async (tx) => {
    const count = (await wipes(tx)) + 1
    await tx.objectStore('doc').clear()
    const store = tx.objectStore('meta')
    await store.clear()
    for (const [key, value] of Object.entries({ ...keep, wipes: count })) await store.put(value, key)
    return count
  })
}

// Keys, backup state and flags.
export const meta = {
  get: async <T = unknown>(key: string): Promise<T | undefined> =>
    (await begin('readonly')).objectStore('meta').get(key) as Promise<T | undefined>,
  set: (key: string, value: unknown): Promise<void> =>
    write(async (tx) => void (await tx.objectStore('meta').put(value, key))),
  // Several at once, all or none. Undefined removes.
  setAll: (entries: Record<string, unknown>): Promise<void> =>
    write((tx) => putAll(tx, entries)),
}
