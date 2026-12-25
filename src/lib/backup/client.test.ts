// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

import 'fake-indexeddb/auto'
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DELETE, GET, PUT } from '../../routes/api/backup/+server.ts'
import { edit, load, meta, undoReplace, wipe } from '../data/db.ts'
import { NewerDataError } from '../data/migrate.ts'
import {
  backupFile,
  backupNow,
  backupStatus,
  changeCode,
  deleteEverything,
  deleteRemote,
  finishDelete,
  FutureDatesError,
  keepPhone,
  listBackups,
  NotFoundError,
  restore,
  restoreFile,
  setUpBackup,
  takeBackup,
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
    expect(await backupStatus()).toEqual({ code, checked: '2026-12-25', conflict: false, overdue: null })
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

  it('goes at most once a day, unless she asks', async () => {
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

  it('checks without uploading when nothing changed', async () => {
    await setUpBackup()
    await note('a')
    await backupNow()
    day('2027-01-20')
    expect(await backupNow()).toBe('notNeeded')
    expect(puts()).toBe(1)
    expect((await backupStatus()).checked).toBe('2027-01-20')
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

  it('records nothing when what it reads back does not decrypt to her data', async () => {
    await setUpBackup()
    await note('a')
    fault = (_, url) => (url.includes('?version=') ? new Response('garbage') : undefined)
    expect(await backupNow()).toBe('failed')
    expect((await backupStatus()).checked).toBeUndefined()
    fault = undefined
    expect(await backupNow()).toBe('notNeeded')
    expect((await backupStatus()).checked).toBe('2026-12-25')
  })

  it('knows its own upload again when the answer was lost and she edited since', async () => {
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

  it('keeps what is on the phone when she chooses that', async () => {
    await backupNow()
    expect(await keepPhone()).toBe('done')
    expect((await restore(code)).doc.days['2026-12-01']).toEqual({ note: 'mine' })
    expect((await backupStatus()).conflict).toBe(false)
  })

  it('takes the newer backup when she chooses that, with undo', async () => {
    await backupNow()
    const found = await takeBackup()
    expect(await notes()).toBe('mine')
    await found.apply()
    expect(await notes()).toBe('theirs')
    expect((await backupStatus()).conflict).toBe(false)
    day('2026-12-27')
    expect(await backupNow()).toBe('notNeeded')
    await undoReplace()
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

  it('brings the newest, or the one she picks, to a new phone and carries on in the same set', async () => {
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
    const newer = await seal(base, { ...(await load())!, version: 2 } as never)
    await expect(restoreFile(code, newer)).rejects.toThrow(NewerDataError)
    const saved = await backupFile()
    day('2026-11-01')
    await expect(restoreFile(code, saved)).rejects.toThrow(FutureDatesError)
    await expect(restore(code)).rejects.toThrow(FutureDatesError)
    expect(await notes()).toBe('new')
  })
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
    await note('a')
    await backupNow()
    sent = []
  })

  it('makes the new set, checks it, then removes the old one', async () => {
    expect(await changeCode()).toBe('done')
    const code = (await backupStatus()).code!
    expect(code).not.toBe(old)
    expect(sent.at(-1)!.method).toBe('DELETE')
    expect(sets()).toBe(1)
    await expect(restore(old)).rejects.toThrow(NotFoundError)
    expect((await restore(code)).doc.days['2026-12-01']).toEqual({ note: 'a' })
  })

  it.each(['PUT', 'GET'])('leaves the old code working when a %s fails, and finishes on retry', async (broken) => {
    let count = 0
    fault = (method, url) => {
      if (method !== broken) return
      // The first GET is the check of the old set.
      if (broken === 'GET' && !(url.includes('?version=') && ++count)) return
      return new TypeError('gone')
    }
    expect(await changeCode()).toBe('unreachable')
    expect((await backupStatus()).code).toBe(old)
    fault = undefined
    expect((await restore(old)).doc.days['2026-12-01']).toEqual({ note: 'a' })
    expect(await changeCode()).toBe('done')
    expect(sets()).toBe(1)
  })

  it('removes the old set later if that was the step that failed', async () => {
    fault = (method) => (method === 'DELETE' ? new TypeError('gone') : undefined)
    expect(await changeCode()).toBe('done')
    expect(sets()).toBe(2)
    fault = undefined
    expect(await finishDelete()).toBe(true)
    expect(sets()).toBe(1)
    expect((await restore((await backupStatus()).code!)).doc.days['2026-12-01']).toBeDefined()
  })

  it('fails without harm when the server has no room for another set', async () => {
    fault = (method) => (method === 'PUT' ? new Response(null, { status: 507 }) : undefined)
    expect(await changeCode()).toBe('failed')
    expect((await backupStatus()).code).toBe(old)
  })
})

describe('deleting', () => {
  let code: string
  beforeEach(async () => {
    code = await setUpBackup()
    await note('a')
    await backupNow()
  })

  it('removes all versions and forgets the code', async () => {
    expect(await deleteRemote()).toBe('done')
    expect(sets()).toBe(0)
    expect((await backupStatus()).code).toBeUndefined()
    expect(await notes()).toBe('a')
  })

  it('wipes the phone at home', async () => {
    expect(await deleteEverything()).toBe('done')
    expect(await load()).toBeNull()
    expect(sets()).toBe(0)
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

  it('does not remove a set she has since restored from', async () => {
    online = false
    await deleteEverything()
    online = true
    await (await restore(code)).apply()
    expect(await finishDelete()).toBe(false)
    expect(sets()).toBe(1)
  })
})
