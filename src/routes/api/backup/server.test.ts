// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

import { createHash } from 'node:crypto'
import { chmodSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DELETE, GET, PUT } from './+server.ts'

// Lets one test make the disk fill up halfway through a write.
const disk = vi.hoisted(() => ({ full: false, synced: [] as string[] }))
vi.mock('node:fs/promises', async (original) => {
  const real = await original<typeof import('node:fs/promises')>()
  return {
    ...real,
    open: async (...args: Parameters<typeof real.open>) => {
      const file = await real.open(...args)
      const sync = file.sync.bind(file)
      file.sync = async () => {
        await sync()
        disk.synced.push(String(args[0]))
      }
      if (disk.full && args[1] === 'wx')
        file.writeFile = async () => {
          await file.write('half')
          throw Object.assign(new Error('no space'), { code: 'ENOSPC' })
        }
      return file
    },
  }
})

const TOKEN = 'a'.repeat(43)
const other = (n: number) => String(n).padStart(43, 'b')
const file = (data = 'AAAA') =>
  JSON.stringify({ format: 'ovary-action-backup', v: 1, salt: 'A'.repeat(22) + '==', iv: 'A'.repeat(16), data })

let dir: string
let logged: unknown[]
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'vaults-'))
  vi.stubEnv('DATA_DIR', dir)
  logged = []
  for (const method of ['log', 'info', 'warn', 'error', 'debug'] as const)
    vi.spyOn(console, method).mockImplementation((...args) => void logged.push(...args))
})
afterEach(() => {
  disk.full = false
  rmSync(dir, { recursive: true, force: true })
  vi.useRealTimers()
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
})

const handlers = { GET, PUT, DELETE }
type Options = { token?: string | null; query?: string; headers?: Record<string, string>; body?: BodyInit }
function call(method: keyof typeof handlers, { token = TOKEN, query = '', headers = {}, body }: Options = {}) {
  const url = new URL(`http://localhost/api/backup${query}`)
  const auth: Record<string, string> = token === null ? {} : { authorization: `Bearer ${token}` }
  const init = { method, headers: { ...auth, ...headers }, body, duplex: 'half' }
  return handlers[method]({ url, request: new Request(url, init) } as unknown as Parameters<typeof GET>[0])
}
const create = (token = TOKEN, body = file()) => call('PUT', { token, body, headers: { 'if-none-match': '*' } })
const replace = (id: string, body = file(), token = TOKEN) =>
  call('PUT', { token, body, headers: { 'if-match': `"${id}"` } })
const idOf = async (response: Response | Promise<Response>) => ((await (await response).json()) as { id: string }).id
const list = async (token = TOKEN) =>
  (await (await call('GET', { token, query: '?versions' })).json()) as { id: string; time: number; size: number }[]
const setDir = (token = TOKEN) => join(dir, 'vaults', createHash('sha256').update(token).digest('hex'))

it('stores under the hash of the token and gives the same bytes back', async () => {
  const response = await create()
  expect(response.status).toBe(201)
  const id = await idOf(response)
  expect(response.headers.get('etag')).toBe(`"${id}"`)
  expect(readdirSync(join(dir, 'vaults'))).toEqual([createHash('sha256').update(TOKEN).digest('hex')])
  expect(readdirSync(setDir())).toEqual([`${id}.json`])
  for (const query of ['', `?version=${id}`]) {
    const got = await call('GET', { query })
    expect(got.status).toBe(200)
    expect(got.headers.get('etag')).toBe(`"${id}"`)
    expect(await got.text()).toBe(file())
  }
  expect(await list()).toEqual([{ id, time: expect.any(Number), size: file().length }])
})

it.each([null, '', 'short', 'a'.repeat(42), 'a'.repeat(44), '../'.repeat(15)])('refuses the token %s', async (token) => {
  await create()
  for (const method of ['GET', 'PUT', 'DELETE'] as const) expect((await call(method, { token })).status).toBe(401)
})

it('says the same about an unknown token whether or not other sets exist', async () => {
  const before = await call('GET', { token: other(1) })
  await create()
  const after = await call('GET', { token: other(1) })
  expect([before.status, after.status]).toEqual([404, 404])
  expect(await before.text()).toBe(await after.text())
  expect((await call('GET', { token: other(1), query: '?versions' })).status).toBe(404)
  expect((await call('DELETE', { token: other(1) })).status).toBe(204)
  expect((await list()).length).toBe(1)
})

it.each(['../secret', '..%2F..%2Fsecret', 'x', '', '0000000001-1790000000000/../x'])(
  'refuses the version id "%s"',
  async (id) => {
    await create()
    writeFileSync(join(dir, 'vaults', 'secret'), 'no')
    expect((await call('GET', { query: `?version=${id}` })).status).toBe(404)
  },
)

it('replaces only the version it was told about', async () => {
  const first = await idOf(create())
  expect((await create()).status).toBe(412)
  expect((await call('PUT', { body: file() })).status).toBe(412)
  const second = await idOf(replace(first))
  expect((await replace(first)).status).toBe(412)
  expect((await replace(second, file(), other(1))).status).toBe(412)
  expect(readdirSync(join(dir, 'vaults')).length).toBe(1)
})

it('lets exactly one of two writes made at once win', async () => {
  const first = await idOf(create())
  const statuses = (await Promise.all([replace(first), replace(first, file('BBBB'))])).map((r) => r.status)
  expect(statuses.sort()).toEqual([201, 412])
  const creations = (await Promise.all([create(other(1)), create(other(1))])).map((r) => r.status)
  expect(creations.sort()).toEqual([201, 412])
})

it('keeps ids in order and unique in one millisecond and after the clock goes back', async () => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime('2026-12-25T12:00:00Z')
  const ids = [await idOf(create())]
  ids.push(await idOf(replace(ids[0]!)))
  vi.setSystemTime('2020-01-01T00:00:00Z')
  ids.push(await idOf(replace(ids[1]!)))
  expect(new Set(ids).size).toBe(3)
  expect([...ids].sort()).toEqual(ids)
  expect((await call('GET')).headers.get('etag')).toBe(`"${ids[2]}"`)
})

it('keeps the newest 10, and the newest of each of 30 days and of 24 months', async () => {
  vi.useFakeTimers({ toFake: ['Date'] })
  let id: string | undefined
  const write = async (time: number) => {
    vi.setSystemTime(time)
    id = await idOf(id ? replace(id) : create())
  }
  // 30 months, one version each, then 40 days with two each.
  for (let m = 0; m < 30; m++) await write(Date.UTC(2023, m, 15))
  for (let d = 0; d < 40; d++) for (const hour of [8, 20]) await write(Date.UTC(2026, 0, 1 + d, hour))
  const times = (await list()).map((v) => new Date(v.time).toISOString())
  const days = times.filter((t) => t >= '2026-01-11')
  // 30 days, and the morning ones of the last 5, which are among the newest 10.
  expect(days.length).toBe(35)
  expect(days.filter((t) => t.includes('T08:')).map((t) => t.slice(0, 10))).toEqual(
    ['02-09', '02-08', '02-07', '02-06', '02-05'].map((d) => `2026-${d}`),
  )
  // 24 months: February and January 2026, which those days cover, and the 22 before them.
  const months = new Set(times.map((t) => t.slice(0, 7)))
  expect(months.size).toBe(24)
  expect(times.filter((t) => t < '2026-01-11').length).toBe(22)
})

it('keeps the newest 10 even when all are from one day', async () => {
  let id = await idOf(create())
  const ids = [id]
  for (let i = 0; i < 12; i++) ids.push((id = await idOf(replace(id))))
  expect((await list()).map((v) => v.id)).toEqual(ids.slice(-10).reverse())
})

it('says when all places are taken, and logs that without saying whose', async () => {
  for (let i = 0; i < 10; i++) await create(other(i))
  const response = await create()
  expect(response.status).toBe(507)
  expect(await response.text()).toBe('all 10 backup places are taken')
  expect(logged.join(' ')).toContain('all 10 backup places are taken')
  expect(logged.join(' ')).not.toMatch(/aaaa|bbbb|[0-9a-f]{64}|localhost/)
})

it('still writes when another set cannot be read, and counts it', async () => {
  await create(other(0))
  chmodSync(setDir(other(0)), 0o000)
  try {
    const id = await idOf(create())
    expect((await replace(id)).status).toBe(201)
    for (let i = 1; i < 9; i++) expect((await create(other(i))).status).toBe(201)
    expect((await create(other(9))).status).toBe(507)
  } finally {
    chmodSync(setDir(other(0)), 0o700)
  }
})

it('syncs the folder after a delete, so a power cut cannot bring the set back', async () => {
  await create()
  disk.synced = []
  await call('DELETE')
  expect(disk.synced).toEqual([join(dir, 'vaults')])
  // Nothing to sync before anything was ever stored.
  rmSync(join(dir, 'vaults'), { recursive: true })
  expect((await call('DELETE')).status).toBe(204)
})

it('never prunes the last one, however old', async () => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime('2000-01-01T00:00:00Z')
  await create()
  vi.setSystemTime('2030-01-01T00:00:00Z')
  expect((await call('GET')).status).toBe(200)
  expect((await list()).length).toBe(1)
})

it('takes at most 10 sets, and frees a place on delete', async () => {
  for (let i = 0; i < 10; i++) expect((await create(other(i))).status).toBe(201)
  expect((await create(other(10))).status).toBe(507)
  expect(readdirSync(join(dir, 'vaults')).length).toBe(10)
  // Existing sets still take new versions.
  expect((await replace((await list(other(0)))[0]!.id, file(), other(0))).status).toBe(201)
  expect((await call('DELETE', { token: other(3) })).status).toBe(204)
  expect((await call('GET', { token: other(3) })).status).toBe(404)
  expect((await create(other(10))).status).toBe(201)
})

it('never serves or counts what a crash left behind, and cleans it up', async () => {
  const id = await idOf(create())
  writeFileSync(join(setDir(), '0000000009-1790000000000.tmp'), 'half')
  for (let i = 0; i < 9; i++) await create(other(i))
  mkdirSync(setDir(other(20)))
  writeFileSync(join(setDir(other(20)), '0000000001-1790000000000.tmp'), 'half')
  expect((await call('GET', { token: other(20) })).status).toBe(404)
  expect((await list()).map((v) => v.id)).toEqual([id])
  await call('DELETE', { token: other(0) })
  expect((await create(other(10))).status).toBe(201)
  expect(readdirSync(setDir())).toEqual([`${id}.json`])
  expect(readdirSync(join(dir, 'vaults'))).not.toContain(createHash('sha256').update(other(20)).digest('hex'))
})

describe('a failed write', () => {
  it('answers 507 on a full disk and leaves the old backups alone', async () => {
    const id = await idOf(create())
    disk.full = true
    expect((await replace(id)).status).toBe(507)
    expect((await create(other(1))).status).toBe(507)
    disk.full = false
    expect(readdirSync(setDir())).toEqual([`${id}.json`])
    expect(readFileSync(join(setDir(), `${id}.json`), 'utf8')).toBe(file())
    expect(readdirSync(join(dir, 'vaults')).length).toBe(1)
  })

  it('answers 500 when the folder cannot be written, without logging the token', async () => {
    const id = await idOf(create())
    chmodSync(setDir(), 0o500)
    expect((await replace(id)).status).toBe(500)
    chmodSync(setDir(), 0o700)
    expect((await list()).map((v) => v.id)).toEqual([id])
    expect(logged.length).toBeGreaterThan(0)
    const text = logged.map(String).join(' ')
    expect(text).not.toContain(TOKEN)
    expect(text).not.toContain(createHash('sha256').update(TOKEN).digest('hex'))
  })
})

it.each([
  'plain text',
  '{"version":1,"periods":[]}',
  file().replace('ovary-action-backup', 'x'),
  file().replace('"v":1', '"v":2'),
  file('not base64!'),
  file(''),
  JSON.stringify({ ...JSON.parse(file()), periods: [] }),
])('stores nothing but a sealed file: %s', async (body) => {
  expect((await create(TOKEN, body)).status).toBe(400)
  expect((await call('GET')).status).toBe(404)
})

it('refuses an upload over 8 MB, whatever its Content-Length says, after reading it out', async () => {
  let pulled = 0
  const body = new ReadableStream({
    pull(controller) {
      controller.enqueue(new Uint8Array(1024 * 1024))
      if (++pulled === 9) controller.close()
    },
  })
  expect((await call('PUT', { body, headers: { 'if-none-match': '*' } })).status).toBe(413)
  expect(pulled).toBe(9)
  expect((await create(TOKEN, file('A'.repeat(8 * 1024 * 1024)))).status).toBe(413)
  expect((await create(TOKEN, file('A'.repeat(7 * 1024 * 1024)))).status).toBe(201)
})
