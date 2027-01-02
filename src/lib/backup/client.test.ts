// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

import 'fake-indexeddb/auto'
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DELETE, GET, PUT } from '../../routes/api/backup/+server.ts'
import { edit, load, meta, wipe } from '../data/db.ts'
import { addDays, today } from '../cycle/dates.ts'
import { NewerDataError, VERSION } from '../data/migrate.ts'
import {
  backupFile,
  backupNow,
  backupStatus,
  changeCode,
  CodeNotStoredError,
  confirmCode,
  deleteEverything,
  finishDelete,
  FutureDatesError,
  keepPhone,
  listBackups,
  NotFoundError,
  restore,
  restoreFile,
  setUpBackup,
  takeBackup,
  undoRestore,
  UnreachableError,
} from './client.ts'
import { newCode } from './code.ts'
import { DamagedError, keysFrom, seal, WrongCodeError } from './crypto.ts'

// The real server code behind a fake network.
let dir: string
let online: boolean
let sent: { method: string; url: string; headers: Headers; body: string }[]
// Changes what one request does: an answer instead of the server's, or nothing to let it through.
let fault: ((method: string, url: string) => Response | Error | undefined) | undefined
async function network(input: string, init: RequestInit = {}) {
  const method = init.method ?? 'GET'
  const url = new URL(input, 'http://localhost')
  sent.push({ method, url: input, headers: new Headers(init.headers), body: String(init.body ?? '') })
  if (!online) throw new TypeError('fetch failed')
  const broken = fault?.(method, input)
  if (broken instanceof Error) throw broken
  if (broken) return broken
  const handler = { GET, PUT, DELETE }[method as 'GET']
  return handler({ url, request: new Request(url, init) } as unknown as Parameters<typeof GET>[0])
}

const day = (date: string) => vi.setSystemTime(new Date(`${date}T12:00:00`))
const note = (text: string) => edit((d) => void (d.days['2026-12-01'] = { note: text }))
const notes = async () => (await load())?.days['2026-12-01']?.note
const puts = () => sent.filter((r) => r.method === 'PUT').length
const sets = () => {
  try {
    return readdirSync(join(dir, 'vaults')).length
  } catch {
    return 0
  }
}
/** Another phone with the same code writes a newer version. */
async function otherPhone(code: string, text: string) {
  const { base, token } = await keysFrom(code)
  const headers = { authorization: `Bearer ${token}` }
  const newest = await network('/api/backup', { headers })
  const doc = { ...(await load())!, days: { '2026-12-01': { note: text } } }
  const condition: Record<string, string> = newest.ok
    ? { 'if-match': newest.headers.get('etag')! }
    : { 'if-none-match': '*' }
  await network('/api/backup', { method: 'PUT', headers: { ...headers, ...condition }, body: await seal(base, doc) })
  sent = []
}

beforeEach(async () => {
  dir = mkdtempSync(join(tmpdir(), 'client-'))
  vi.stubEnv('DATA_DIR', dir)
  vi.stubGlobal('fetch', network)
  // None on Node 22; a newer Node's holds a "closed app"'s lock for ever, as no browser does.
  vi.stubGlobal('navigator', { locks: undefined })
  vi.useFakeTimers({ toFake: ['Date'] })
  day('2026-12-25')
  online = true
  sent = []
  fault = undefined
  await load().catch(() => {})
  await wipe()
})
afterEach(() => {
  rmSync(dir, { recursive: true, force: true })
  vi.useRealTimers()
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('backupNow', () => {
  it('does nothing before a code exists, or before there is anything to keep', async () => {
    await note('a')
    expect(await backupNow()).toBe('notNeeded')
    await wipe()
    await setUpBackup()
    expect(await backupNow()).toBe('notNeeded')
    expect(sent).toEqual([])
  })

  it('keeps one code, saves, reads it back and records the day', async () => {
    const code = await setUpBackup()
    expect(await setUpBackup()).toBe(code)
    await note('a')
    expect(await backupNow()).toBe('done')
    expect(sent.map((r) => r.method)).toEqual(['GET', 'PUT', 'GET'])
    expect(sent[2]!.url).toContain('?version=')
    expect(await backupStatus()).toEqual({
      code,
      confirmed: false,
      checked: '2026-12-25',
      conflict: false,
      failed: false,
      overdue: null,
      futureDates: false,
    })
  })

  it('sends the token only in the header, and the code nowhere', async () => {
    const code = await setUpBackup()
    const { token } = await keysFrom(code)
    await note('made-up words')
    await backupNow()
    await restore(code)
    const bare = code.replaceAll('-', '')
    for (const request of sent) {
      expect(request.headers.get('authorization')).toBe(`Bearer ${token}`)
      for (const text of [request.url, request.body, JSON.stringify([...request.headers])]) {
        expect(text).not.toContain(code)
        expect(text).not.toContain(bare)
        expect(text).not.toContain('made-up words')
      }
      expect(request.url).not.toContain(token)
      // Without it SvelteKit checks the Origin of a DELETE, which a proxy can change.
      if (request.method !== 'GET') expect(request.headers.get('content-type')).toBe('application/json')
    }
  })

  it('goes at most once a day, unless asked', async () => {
    await setUpBackup()
    await note('a')
    await backupNow()
    await note('b')
    expect(await backupNow()).toBe('notNeeded')
    expect(puts()).toBe(1)
    expect(await backupNow(true)).toBe('done')
    await note('c')
    day('2026-12-26')
    expect(await backupNow()).toBe('done')
    expect(puts()).toBe(3)
  })

  it('counts local days', async () => {
    await setUpBackup()
    await note('a')
    vi.setSystemTime(new Date(2026, 11, 25, 23, 59))
    await backupNow()
    await note('b')
    vi.setSystemTime(new Date(2026, 11, 26, 0, 1))
    expect(await backupNow()).toBe('done')
  })

  // The server sees which days have a version and how big it is, so neither may depend on what is logged.
  it('saves a version on every day it is opened, changed or not', async () => {
    await setUpBackup()
    const starts = ['2026-07-06', '2026-08-03', '2026-09-02']
    const sizes = new Set<number>()
    const patterns = new Set<string>()
    const expected: string[] = []
    for (let date = '2026-07-01'; date <= '2026-09-07'; date = addDays(date, 1)) {
      day(date)
      if (starts.includes(date)) await edit((d) => void d.periods.push({ start: date }))
      if (date < starts[0]!) continue
      expected.push(date)
      sent = []
      expect(await backupNow()).toBe('done')
      patterns.add(sent.map((r) => r.method).join())
      sizes.add(sent[1]!.body.length)
    }
    const set = join(dir, 'vaults', readdirSync(join(dir, 'vaults'))[0]!)
    const dates = readdirSync(set).map((name) => today(new Date(Number(name.slice(11, 24)))))
    // Retention thins old days; the recent ones are all there, whether anything was logged or not.
    expect(dates.sort().slice(-30)).toEqual(expected.slice(-30))
    expect([...sizes]).toHaveLength(1)
    // All but the first, which creates the set, look the same.
    expect([...patterns]).toEqual(['GET,PUT,GET'])
  })

  it('is not run twice at once', async () => {
    await setUpBackup()
    await note('a')
    expect(await Promise.all([backupNow(), backupNow()])).toEqual(['done', 'notNeeded'])
    expect(puts()).toBe(1)
  })

  it('takes turns with another tab', async () => {
    let tail: Promise<unknown> = Promise.resolve()
    const locks = {
      request: (_name: string, job: () => Promise<unknown>) => {
        const result = tail.then(job)
        tail = result.catch(() => {})
        return result
      },
    }
    vi.stubGlobal('navigator', { locks })
    await setUpBackup()
    await note('a')
    vi.resetModules()
    const tab = await import('./client.ts')
    expect(await Promise.all([backupNow(), tab.backupNow()])).toEqual(['done', 'notNeeded'])
    expect(puts()).toBe(1)
  })

  it('gives up after 5 seconds, and reports it without throwing', async () => {
    await setUpBackup()
    await note('a')
    const timeout = vi.spyOn(AbortSignal, 'timeout').mockReturnValue(AbortSignal.abort())
    fault = () => new DOMException('timed out', 'TimeoutError')
    expect(await backupNow()).toBe('unreachable')
    expect(timeout).toHaveBeenCalledWith(5000)
  })

  it.each([
    ['unreachable', 502],
    ['failed', 500],
    ['failed', 507],
  ])('reports %s on status %i', async (result, status) => {
    await setUpBackup()
    await note('a')
    fault = (method) => (method === 'PUT' ? new Response(null, { status }) : undefined)
    expect(await backupNow()).toBe(result)
    expect((await backupStatus()).checked).toBeUndefined()
  })

  it('records nothing when what it reads back does not decrypt to the entries', async () => {
    await setUpBackup()
    await note('a')
    fault = (_, url) => (url.includes('?version=') ? new Response('garbage') : undefined)
    expect(await backupNow()).toBe('failed')
    expect((await backupStatus()).checked).toBeUndefined()
    fault = undefined
    expect(await backupNow()).toBe('done')
    expect((await backupStatus()).checked).toBe('2026-12-25')
  })

  it('knows its own upload again when the answer was lost and there were edits since', async () => {
    await setUpBackup()
    await note('a')
    await backupNow()
    await note('b')
    day('2026-12-26')
    fault = (_, url) => (url.includes('?version=') ? new TypeError('lost') : undefined)
    expect(await backupNow()).toBe('unreachable')
    await note('c')
    fault = undefined
    expect(await backupNow()).toBe('done')
  })

  it('writes the set again if the server lost it', async () => {
    await setUpBackup()
    await note('a')
    await backupNow()
    rmSync(join(dir, 'vaults'), { recursive: true })
    day('2026-12-26')
    expect(await backupNow()).toBe('done')
  })

  it('knows its own upload after two lost requests in a row', async () => {
    await setUpBackup()
    await note('a')
    await backupNow()
    await note('b')
    day('2026-12-26')
    fault = (_, url) => (url.includes('?version=') ? new TypeError('lost') : undefined)
    expect(await backupNow()).toBe('unreachable')
    await note('c')
    fault = (method) => (method === 'PUT' ? new TypeError('lost') : undefined)
    expect(await backupNow()).toBe('unreachable')
    fault = undefined
    expect(await backupNow()).toBe('done')
  })

  it('remembers a conflict found by the upload itself', async () => {
    await setUpBackup()
    await note('a')
    fault = (method) => (method === 'PUT' ? new Response(null, { status: 412 }) : undefined)
    expect(await backupNow()).toBe('conflict')
    expect((await backupStatus()).conflict).toBe(true)
  })

  it('says when there are dates after today, which a restore would refuse', async () => {
    await setUpBackup()
    day('2027-12-01')
    await edit((d) => void (d.days['2027-12-01'] = { note: 'clock a year ahead' }))
    day('2026-12-25')
    expect(await backupNow()).toBe('done')
    expect((await backupStatus()).futureDates).toBe(true)
  })

  it('reads the version id from an ETag a proxy has changed', async () => {
    const code = await setUpBackup()
    await note('a')
    await backupNow()
    vi.stubGlobal('fetch', async (input: string, init?: RequestInit) => {
      const response = await network(input, init)
      const headers = new Headers(response.headers)
      const etag = headers.get('etag')
      if (etag) headers.set('etag', `W/${etag.slice(0, -1)}-gzip"`)
      return new Response(response.body, { status: response.status, headers })
    })
    await note('b')
    day('2026-12-26')
    expect(await backupNow()).toBe('done')
    expect((await backupStatus()).code).toBe(code)
  })
})

describe('a conflict', () => {
  let code: string
  beforeEach(async () => {
    code = await setUpBackup()
    await note('mine')
    await backupNow()
    await otherPhone(code, 'theirs')
    day('2026-12-26')
  })

  it('stops and asks, overwriting nothing', async () => {
    expect(await backupNow()).toBe('conflict')
    expect(await backupNow(true)).toBe('conflict')
    expect(await changeCode()).toBe('conflict')
    expect(puts()).toBe(0)
    expect(sent.some((r) => r.method === 'DELETE')).toBe(false)
    expect((await backupStatus()).conflict).toBe(true)
    expect(await notes()).toBe('mine')
  })

  it('keeps what is on the phone when that is chosen, and theirs stays on the server', async () => {
    await backupNow()
    expect(await keepPhone()).toBe('done')
    expect((await restore(code)).doc.days['2026-12-01']).toEqual({ note: 'mine' })
    const kept = await Promise.all((await listBackups(code)).map((v) => restore(code, v.id)))
    expect(kept.map((f) => f.doc.days['2026-12-01']!.note)).toContain('theirs')
    expect((await backupStatus()).conflict).toBe(false)
  })

  it('takes the newer backup when that is chosen, with undo', async () => {
    await backupNow()
    const found = await takeBackup()
    expect(await notes()).toBe('mine')
    await found.apply()
    expect(await notes()).toBe('theirs')
    expect((await backupStatus()).conflict).toBe(false)
    day('2026-12-27')
    expect(await backupNow()).toBe('done')
    await undoRestore()
    expect(await notes()).toBe('mine')
  })
})

describe('restore', () => {
  let code: string
  beforeEach(async () => {
    code = await setUpBackup()
    await note('old')
    await backupNow()
    day('2026-12-26')
    await note('new')
    await backupNow()
  })
  const newPhone = () => wipe()

  it('goes back to the code from before when a restore with another code is undone', async () => {
    await newPhone()
    const own = await setUpBackup()
    await note('own')
    await backupNow()
    await confirmCode(own)
    const kept = [await meta.get('backupState'), await meta.get('oldTokens')]
    await (await restore(code)).apply()
    expect((await backupStatus()).code).toBe(code)
    await undoRestore()
    expect(await notes()).toBe('own')
    expect([(await backupStatus()).code, await meta.get('backupState'), await meta.get('oldTokens')]).toEqual([own, ...kept])
    day('2026-12-27')
    expect(await backupNow()).toBe('done')
    expect((await restore(code)).doc.days['2026-12-01']).toEqual({ note: 'new' })
    expect((await listBackups(own)).length).toBe(2)
  })

  it('leaves no other code behind on a phone that had none, and still removes what was waiting', async () => {
    const { token } = await keysFrom(code)
    await newPhone()
    await note('own')
    await meta.setAll({ deleteTokens: [token], deletePending: true })
    await (await restore(code)).apply()
    expect(await meta.get('deleteTokens')).toBeUndefined()
    await undoRestore()
    expect(await notes()).toBe('own')
    expect((await backupStatus()).code).toBeUndefined()
    expect(await meta.get('backupState')).toBeUndefined()
    expect([await meta.get('deleteTokens'), await meta.get('deletePending')]).toEqual([[token], true])
    expect(await setUpBackup()).not.toBe(code)
  })

  it('keeps entries and code together when undone twice', async () => {
    await newPhone()
    const own = await setUpBackup()
    await note('own')
    await (await restore(code)).apply()
    await undoRestore()
    await undoRestore()
    expect([await notes(), (await backupStatus()).code]).toEqual(['new', code])
    await undoRestore()
    expect([await notes(), (await backupStatus()).code]).toEqual(['own', own])
  })

  it('still deletes a backup it sent with the other code, after the undo', async () => {
    await newPhone()
    await note('own')
    await (await restore(code)).apply()
    // Stored, though the answer that says so is lost.
    fault = (_, url) => (url.includes('?version=') ? new TypeError('lost') : undefined)
    expect(await backupNow()).not.toBe('done')
    fault = undefined
    await undoRestore()
    expect(await deleteEverything()).toBe('done')
    await expect(listBackups(code)).rejects.toThrow(NotFoundError)
  })

  it('keeps a code that was made after the restore, also when that is undone', async () => {
    await newPhone()
    await setUpBackup()
    await note('own')
    await (await restore(code)).apply()
    expect(await changeCode()).toBe('done')
    const made = (await backupStatus()).code
    await undoRestore()
    expect(await notes()).toBe('own')
    expect((await backupStatus()).code).toBe(made)
  })

  it('brings the newest, or a picked one, to a new phone and carries on in the same set', async () => {
    await newPhone()
    const typed = code.toLowerCase().replaceAll('-', ' ')
    const versions = await listBackups(typed)
    expect(versions.length).toBe(2)
    expect((await restore(typed)).doc.days['2026-12-01']).toEqual({ note: 'new' })
    const older = await restore(typed, versions[1]!.id)
    expect(await load()).toBeNull()
    await older.apply()
    expect(await notes()).toBe('old')
    expect((await backupStatus()).code).toBe(code)
    expect(await backupNow()).toBe('done')
    expect(sets()).toBe(1)
  })

  it('keeps the newest when a new phone restores an older one the same day', async () => {
    await newPhone()
    const versions = await listBackups(code)
    await (await restore(code, versions[1]!.id)).apply()
    expect(await backupNow()).toBe('done')
    expect((await restore(code, versions[0]!.id)).doc.days['2026-12-01']).toEqual({ note: 'new' })
  })

  it('finds nothing for a wrong code, and says when it cannot look', async () => {
    await expect(restore(newCode())).rejects.toThrow(NotFoundError)
    await expect(restore('123')).rejects.toThrow(WrongCodeError)
    online = false
    await expect(restore(code)).rejects.toThrow(UnreachableError)
    expect(await notes()).toBe('new')
  })

  it('calls a changed file on the server damaged, as the code is known to be right', async () => {
    const set = join(dir, 'vaults', readdirSync(join(dir, 'vaults'))[0]!)
    const name = readdirSync(set).sort().at(-1)!
    const file = JSON.parse(readFileSync(join(set, name), 'utf8'))
    writeFileSync(join(set, name), JSON.stringify({ ...file, iv: 'A'.repeat(16) }))
    await expect(restore(code)).rejects.toThrow(DamagedError)
  })

  it('opens a saved file without the server, and keeps the code already in use', async () => {
    const saved = await backupFile()
    online = false
    await newPhone()
    await expect(restoreFile(newCode(), saved)).rejects.toThrow(WrongCodeError)
    await (await restoreFile(code, saved)).apply()
    expect(await notes()).toBe('new')
    expect((await backupStatus()).code).toBe(code)
    await wipe()
    const current = await setUpBackup()
    await (await restoreFile(code, saved)).apply()
    expect((await backupStatus()).code).toBe(current)
  })

  it('refuses newer data and dates after today, changing nothing', async () => {
    const { base } = await keysFrom(code)
    const newer = await seal(base, { ...(await load())!, version: VERSION + 1 } as never)
    await expect(restoreFile(code, newer)).rejects.toThrow(NewerDataError)
    const saved = await backupFile()
    day('2026-11-01')
    await expect(restoreFile(code, saved)).rejects.toThrow(FutureDatesError)
    await expect(restore(code)).rejects.toThrow(FutureDatesError)
    expect(await notes()).toBe('new')
  })
})

it('counts again from the day the date was put right, when a backup was made while it was ahead', async () => {
  await setUpBackup()
  await note('a')
  day('2027-06-01')
  await backupNow()
  online = false
  for (const [date, overdue] of [['2027-01-10', null], ['2027-01-23', null], ['2027-01-24', 14], ['2027-06-02', 143]] as const) {
    day(date)
    await backupNow()
    expect((await backupStatus()).overdue).toBe(overdue)
  }
})

it('says nothing after a flight west', async () => {
  await setUpBackup()
  await note('a')
  day('2027-03-02')
  await backupNow()
  day('2027-03-01')
  online = false
  await backupNow()
  expect((await backupStatus()).checked).toBe('2027-03-02')
})

it('leaves the dates alone when it is the clock that is behind', async () => {
  vi.stubGlobal('__BUILD_TIME__', '2026-12-01T00:00:00Z')
  await setUpBackup()
  await note('a')
  await backupNow()
  const before = await meta.get('backupState')
  online = false
  day('2020-01-01')
  await backupNow()
  expect(await meta.get('backupState')).toEqual(before)
})

it('warns after 14 days without a backup, counted from setting it up if there never was one', async () => {
  expect((await backupStatus()).overdue).toBeNull()
  await setUpBackup()
  await note('a')
  online = false
  await backupNow()
  day('2027-01-07')
  expect((await backupStatus()).overdue).toBeNull()
  day('2027-01-08')
  expect((await backupStatus()).overdue).toBe(14)
  online = true
  await backupNow()
  expect((await backupStatus()).overdue).toBeNull()
})

describe('changeCode', () => {
  let old: string
  beforeEach(async () => {
    old = await setUpBackup()
    expect(await confirmCode(old)).toBe(true)
    await note('a')
    await backupNow()
    sent = []
  })
  const current = async () => (await backupStatus()).code!
  const opens = async (code: string) => expect((await restore(code)).doc.days['2026-12-01']).toEqual({ note: 'a' })

  it('keeps the old set until the new code is typed back', async () => {
    expect(await changeCode()).toBe('done')
    const code = await current()
    expect(code).not.toBe(old)
    expect((await backupStatus()).confirmed).toBe(false)
    await finishDelete()
    day('2026-12-26')
    await backupNow()
    expect(sets()).toBe(2)
    await opens(old)
    expect(await confirmCode(old)).toBe(false)
    expect(await confirmCode('nonsense')).toBe(false)
    expect(sets()).toBe(2)
    expect(await confirmCode(code.toLowerCase().replaceAll('-', ' '))).toBe(true)
    expect((await backupStatus()).confirmed).toBe(true)
    expect(sets()).toBe(1)
    await expect(restore(old)).rejects.toThrow(NotFoundError)
    await opens(code)
  })

  it('knows the version it put in the new set as its own', async () => {
    await changeCode()
    await note('b')
    expect(await backupNow(true)).toBe('done')
  })

  it('removes every replaced set when a second new code is confirmed', async () => {
    await changeCode()
    await changeCode()
    expect(sets()).toBe(3)
    expect(await confirmCode(await current())).toBe(true)
    expect(sets()).toBe(1)
  })

  // Cut at each request in turn, before the server gets it or after.
  it.each([1, 2, 3, 4, 5, 6])('leaves both codes working when cut at request %i', async (at) => {
    for (const reached of [false, true]) {
      let count = 0
      const before = await current()
      vi.stubGlobal('fetch', async (input: string, init?: RequestInit) => {
        if (++count !== at) return network(input, init)
        if (reached) await network(input, init)
        throw new TypeError('cut')
      })
      const result = await changeCode()
      vi.stubGlobal('fetch', network)
      expect(result).toBe('unreachable')
      expect(await current()).toBe(before)
      await opens(before)
      await finishDelete()
      await opens(before)
    }
    expect(await changeCode()).toBe('done')
    await finishDelete()
    await opens(old)
    await opens(await current())
    expect(sets()).toBe(2)
  })

  it('makes exactly those six requests, and no delete', async () => {
    await changeCode()
    expect(sent.map((r) => r.method)).toEqual(['GET', 'PUT', 'GET', 'GET', 'PUT', 'GET'])
  })

  it('removes the old set later if that was the step that failed', async () => {
    await changeCode()
    fault = (method) => (method === 'DELETE' ? new TypeError('gone') : undefined)
    expect(await confirmCode(await current())).toBe(true)
    expect(sets()).toBe(2)
    fault = undefined
    // No entries were deleted, so there is nothing to announce.
    expect(await finishDelete()).toBe(false)
    expect(sets()).toBe(1)
    await opens(await current())
  })

  it('fails without harm when the server has no room for another set', async () => {
    fault = (method) => (method === 'PUT' ? new Response(null, { status: 507 }) : undefined)
    expect(await changeCode()).toBe('failed')
    expect(await current()).toBe(old)
  })
})

describe('restoring with another code', () => {
  let other: string
  let own: string
  // A set from an old phone, then a new phone that made its own code before restoring.
  beforeEach(async () => {
    other = await setUpBackup()
    await note('old phone')
    await backupNow()
    await wipe()
    own = await setUpBackup()
    await note('this phone')
    await backupNow()
    await (await restore(other)).apply()
  })

  it('leaves the previous set alone at a normal opening, also after confirming a later code', async () => {
    expect(await finishDelete()).toBe(false)
    await changeCode()
    await confirmCode((await backupStatus()).code!)
    expect(sets()).toBe(2)
    expect((await restore(own)).doc.days['2026-12-01']).toEqual({ note: 'this phone' })
  })

  it('removes it with delete everything', async () => {
    expect(await deleteEverything()).toBe('done')
    expect(sets()).toBe(0)
  })

  it('removes it later when everything is deleted away from home', async () => {
    online = false
    expect(await deleteEverything()).toBe('pending')
    online = true
    expect(await finishDelete()).toBe(true)
    expect(sets()).toBe(0)
  })

  it('takes it off the list when that code is used again', async () => {
    await (await restore(own)).apply()
    expect(await meta.get('oldTokens')).toEqual([{ token: (await keysFrom(other)).token }])
  })

  it('counts a typed code as confirmed, but not one the phone already had', async () => {
    expect((await backupStatus()).confirmed).toBe(true)
    await wipe()
    await setUpBackup()
    await note('x')
    await backupNow()
    await (await takeBackup()).apply()
    expect((await backupStatus()).confirmed).toBe(false)
  })
})

describe('a refused backup', () => {
  const refuse = () => (fault = (method) => (method === 'PUT' ? new Response('', { status: 507 }) : undefined))
  const failed = async () => (await backupStatus()).failed

  it('is remembered until one works, and a server out of reach is not', async () => {
    await setUpBackup()
    await note('a')
    online = false
    expect(await backupNow()).toBe('unreachable')
    expect(await failed()).toBe(false)
    online = true
    refuse()
    expect(await backupNow()).toBe('failed')
    expect(await failed()).toBe(true)
    online = false
    await backupNow()
    expect(await failed()).toBe(true)
    online = true
    fault = undefined
    expect(await backupNow()).toBe('done')
    expect(await failed()).toBe(false)
  })
})

describe('deleting', () => {
  let code: string
  beforeEach(async () => {
    code = await setUpBackup()
    await note('a')
    await backupNow()
  })

  it('wipes the phone at home', async () => {
    expect(await deleteEverything()).toBe('done')
    expect(await load()).toBeNull()
    expect(sets()).toBe(0)
    expect((await backupStatus()).code).toBeUndefined()
    expect(await meta.get('deleteTokens')).toBeUndefined()
  })

  it('wipes the phone away from home, keeping only the token, and finishes later', async () => {
    online = false
    expect(await deleteEverything()).toBe('pending')
    expect(await load()).toBeNull()
    expect(await meta.get('backupCode')).toBeUndefined()
    expect(await meta.get('deleteTokens')).toEqual([(await keysFrom(code)).token])
    expect(await finishDelete()).toBe(false)
    online = true
    expect(await finishDelete()).toBe(true)
    expect(sets()).toBe(0)
    expect(await finishDelete()).toBe(false)
  })

  it('does not remove a set that was restored from since', async () => {
    online = false
    await deleteEverything()
    online = true
    await (await restore(code)).apply()
    expect(await finishDelete()).toBe(false)
    expect(sets()).toBe(1)
  })
})

describe('delete everything, cut at every step', () => {
  // Three sets to remove: the one in use, one from before a new code, and that of the unfinished code.
  async function threeSets() {
    await setUpBackup()
    await note('private')
    await backupNow()
    await changeCode()
    await confirmCode((await backupStatus()).code!)
    await changeCode()
    await changeCode()
    expect(sets()).toBeGreaterThan(1)
    sent = []
    return sets()
  }
  const deletes = () => sent.filter((r) => r.method === 'DELETE').length
  const wiped = async () => {
    expect(await load()).toBeNull()
    expect(await meta.get('backupCode')).toBeUndefined()
    expect(await meta.get('nextBackupCode')).toBeUndefined()
    expect(await meta.get('backupState')).toBeUndefined()
  }
  // The app is closed and opened again: nothing in memory, the same storage and server.
  const reopened = async () => {
    fault = undefined
    vi.resetModules()
    return import('./client.ts')
  }

  it('has wiped the phone before the first request, and finishes after a restart, wherever it is cut', async () => {
    const all = await threeSets()
    for (let cut = 1; cut <= all; cut++) {
      await wipe()
      rmSync(join(dir, 'vaults'), { recursive: true, force: true })
      const count = await threeSets()
      let removed = 0
      fault = (method) => (method === 'DELETE' && ++removed === cut ? (new Promise(() => {}) as never) : undefined)
      // Never answers: the app is closed while it waits.
      const fresh = await reopened()
      fault = (method) => (method === 'DELETE' && ++removed === cut ? (new Promise(() => {}) as never) : undefined)
      void fresh.deleteEverything()
      await vi.waitFor(() => expect(deletes()).toBe(cut))
      await wiped()
      expect(await meta.get<string[]>('deleteTokens')).toHaveLength(count - cut + 1)
      const later = await reopened()
      expect(await later.finishDelete()).toBe(true)
      expect(sets()).toBe(0)
      expect(await later.finishDelete()).toBe(false)
    }
  })

  it('says it wiped before it waits for the server', async () => {
    await threeSets()
    fault = () => new Promise(() => {}) as never
    const client = await reopened()
    fault = () => new Promise(() => {}) as never
    const said = vi.fn()
    void client.deleteEverything(said)
    await vi.waitFor(() => expect(said).toHaveBeenCalled())
    await wiped()
  })

  it('changes nothing if the phone cannot be wiped', async () => {
    const count = await threeSets()
    vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError')
    })
    await expect(deleteEverything()).rejects.toThrow()
    vi.restoreAllMocks()
    expect(await notes()).toBe('private')
    expect((await backupStatus()).code).toBeDefined()
    expect([sets(), deletes()]).toEqual([count, 0])
  })

  it('does not call old backups removed when only a replaced code’s set went', async () => {
    await setUpBackup()
    await note('a')
    await backupNow()
    await changeCode()
    online = false
    await confirmCode((await backupStatus()).code!)
    online = true
    expect(sets()).toBe(2)
    expect(await finishDelete()).toBe(false)
    expect(sets()).toBe(1)
  })
})

describe('restore', () => {
  it('says so when the data is back but the code could not be stored', async () => {
    const code = await setUpBackup()
    await note('a')
    await backupNow()
    await wipe()
    const found = await restore(code)
    const put = IDBObjectStore.prototype.put
    vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(function (this: IDBObjectStore, value, key) {
      if (this.name === 'meta') throw new DOMException('full', 'QuotaExceededError')
      return put.call(this, value, key)
    })
    await expect(found.apply()).rejects.toThrow(CodeNotStoredError)
    expect(await notes()).toBe('a')
  })
})
