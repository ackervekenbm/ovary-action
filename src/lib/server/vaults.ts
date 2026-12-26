// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

// The backup sets on disk: DATA_DIR/vaults/<SHA-256 of the token>/<version id>.json. The server can read none
// of it. The token is never compared with anything stored, only hashed into a folder name.
import { createHash, randomUUID } from 'node:crypto'
import { mkdir, open, readdir, readFile, rename, rm, rmdir, stat } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { env } from './env.ts'

const MAX_SETS = 10
// A counter, which orders the versions even if the clock goes back, then the time of writing.
const VERSION_FILE = /^(\d{10}-\d{13})\.json$/

export class MismatchError extends Error {}
export class SetsFullError extends Error {}

const root = () => join(env('DATA_DIR', 'data'), 'vaults')
const folder = (token: string) => join(root(), createHash('sha256').update(token).digest('hex'))

// One job at a time, so a check and the write after it cannot be split by another request.
let tail: Promise<unknown> = Promise.resolve()
function queue<T>(job: () => Promise<T>): Promise<T> {
  const result = tail.then(job)
  tail = result.catch(() => {})
  return result
}

async function entries(dir: string) {
  try {
    return await readdir(dir, { withFileTypes: true })
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === 'ENOENT') return []
    throw e
  }
}

// Newest first. Anything else in the folder, such as a half-written file, does not exist.
const ids = async (dir: string) =>
  (await entries(dir))
    .flatMap((f) => VERSION_FILE.exec(f.name)?.[1] ?? [])
    .sort()
    .reverse()
const path = (dir: string, id: string) => join(dir, `${id}.json`)
const written = (id: string) => Number(id.slice(11))

export const versions = (token: string) =>
  queue(async () => {
    const dir = folder(token)
    return Promise.all(
      (await ids(dir)).map(async (id) => ({ id, time: written(id), size: (await stat(path(dir, id))).size })),
    )
  })

// The version with this id, or the newest.
export const read = (token: string, id?: string) =>
  queue(async () => {
    const dir = folder(token)
    const all = await ids(dir)
    const found = id === undefined ? all[0] : all.find((v) => v === id)
    return found ? { id: found, body: await readFile(path(dir, found), 'utf8') } : null
  })

async function sync(target: string, flags = 'r') {
  const handle = await open(target, flags)
  try {
    await handle.sync()
  } finally {
    await handle.close()
  }
}

// Removes what a crash left behind, and counts the sets. Only called from the queue, so nothing is in use.
async function sweep(): Promise<number> {
  let sets = 0
  for (const entry of await entries(root())) {
    if (!entry.isDirectory() || !/^[0-9a-f]{64}$/.test(entry.name)) continue
    const dir = join(root(), entry.name)
    try {
      for (const file of await entries(dir)) if (file.name.endsWith('.tmp')) await rm(join(dir, file.name))
      if ((await ids(dir)).length) sets++
      else await rmdir(dir).catch(() => {})
    } catch (e) {
      // One bad folder must not stop the others. It keeps its place.
      sets++
      console.warn('backup: a set folder cannot be read', (e as NodeJS.ErrnoException).code)
    }
  }
  return sets
}

// The newest 10, and the newest of each of the last 30 days and 24 months that have one. Counted in versions, not from today,
// so a long pause or a wrong clock never empties a set.
async function prune(dir: string) {
  const all = await ids(dir)
  const keep = new Set(all.slice(0, 10))
  for (const [length, count] of [
    [10, 30],
    [7, 24],
  ] as const) {
    const seen = new Set<string>()
    for (const id of all) {
      const period = new Date(written(id)).toISOString().slice(0, length)
      if (seen.has(period) || seen.size === count) continue
      seen.add(period)
      keep.add(id)
    }
  }
  for (const id of all) if (!keep.has(id)) await rm(path(dir, id))
}

// `expected` is the newest version the caller knows of, or null if there must be none.
export const write = (token: string, body: string, expected: string | null): Promise<string> =>
  queue(async () => {
    await mkdir(root(), { recursive: true })
    const sets = await sweep()
    const dir = folder(token)
    const newest = (await ids(dir))[0]
    if ((newest ?? null) !== expected) throw new MismatchError()
    if (!newest && sets >= MAX_SETS) throw new SetsFullError()
    const counter = Number(newest?.slice(0, 10) ?? 0) + 1
    const id = `${String(counter).padStart(10, '0')}-${String(Date.now()).padStart(13, '0')}`
    const temp = join(dir, `${randomUUID()}.tmp`)
    try {
      await mkdir(dir, { recursive: true })
      const file = await open(temp, 'wx')
      try {
        await file.writeFile(body)
        await file.sync()
      } finally {
        await file.close()
      }
      await rename(temp, path(dir, id))
      for (const target of [dir, root(), dirname(root())]) await sync(target)
    } catch (e) {
      await rm(temp, { force: true }).catch(() => {})
      if (!newest) await rmdir(dir).catch(() => {})
      throw e
    }
    // Only now that the new one is safely down. Failing here loses nothing.
    await prune(dir).catch((e: NodeJS.ErrnoException) => console.warn('backup: pruning failed', e.code))
    return id
  })

export const remove = (token: string) =>
  queue(async () => {
    await rm(folder(token), { recursive: true, force: true })
    // Before the phone forgets the token: a power cut must not bring the set back.
    await sync(root()).catch((e: NodeJS.ErrnoException) => {
      if (e.code !== 'ENOENT') throw e
    })
  })
