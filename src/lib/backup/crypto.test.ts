// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { emptyDoc, type Doc } from '../cycle/types.ts'
import { NewerDataError, VERSION } from '../data/migrate.ts'
import { newCode } from './code.ts'
import { DamagedError, keysFrom, open, seal, WrongCodeError } from './crypto.ts'

const doc: Doc = {
  ...emptyDoc(),
  periods: [{ start: '2026-07-06', end: '2026-07-10' }],
  days: { '2026-07-06': { flow: 'medium', note: 'made-up note zażółć' } },
}
const code = '7M4QK-2WXNB-9RT5H-C3DFG-8JPVZ' // made up
const { base, token } = await keysFrom(code)

it('gives back what was sealed', async () => {
  expect(await open(base, await seal(base, doc))).toEqual(doc)
})

it('derives the same token however the code is typed, and a different one for another code', async () => {
  expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/)
  expect((await keysFrom(code.toLowerCase().replaceAll('-', ' '))).token).toBe(token)
  expect((await keysFrom(newCode())).token).not.toBe(token)
  expect(base.extractable).toBe(false)
})

it('gives different files for the same document, padded to 64 KiB, with no plain text in them', async () => {
  const [a, b] = [await seal(base, doc), await seal(base, doc)]
  const [x, y] = [JSON.parse(a), JSON.parse(b)]
  expect(Object.keys(x)).toEqual(['format', 'v', 'salt', 'iv', 'data'])
  for (const key of ['salt', 'iv', 'data']) expect(x[key]).not.toBe(y[key])
  for (const text of [a, Buffer.from(x.data, 'base64').toString('latin1')])
    for (const plain of ['2026-07', 'periods', 'made-up', 'medium']) expect(text).not.toContain(plain)
  // 16 bytes of tag.
  expect(Buffer.from(x.data, 'base64').length).toBe(65536 + 16)
  const big = { ...doc, days: { '2026-07-06': { note: 'ż'.repeat(40_000) } } }
  expect(Buffer.from(JSON.parse(await seal(base, big)).data, 'base64').length).toBe(2 * 65536 + 16)
})

it('says the code does not open it for another code', async () => {
  const other = await keysFrom(newCode())
  await expect(open(other.base, await seal(base, doc))).rejects.toThrow(WrongCodeError)
})

it('refuses a file with one changed byte, in any field', async () => {
  const file = JSON.parse(await seal(base, doc))
  for (const key of ['salt', 'iv', 'data']) {
    const bytes = Buffer.from(file[key], 'base64')
    bytes[3]! ^= 1
    const changed = JSON.stringify({ ...file, [key]: bytes.toString('base64') })
    await expect(open(base, changed)).rejects.toThrow(WrongCodeError) // AES-GCM can't tell which
  }
})

it.each(['', 'not json', '{}', '{"format":"ovary-action-backup","v":1}', '{"format":"other","v":1,"salt":"","iv":"","data":""}'])(
  'calls a broken file damaged: %s',
  async (text) => {
    await expect(open(base, text)).rejects.toThrow(DamagedError)
  },
)

it('says so when the file or the document inside is from a newer app', async () => {
  const file = JSON.parse(await seal(base, doc))
  await expect(open(base, JSON.stringify({ ...file, v: 2, extra: 1 }))).rejects.toThrow(NewerDataError)
  await expect(open(base, await seal(base, { ...doc, version: VERSION + 1 } as unknown as Doc))).rejects.toThrow(NewerDataError)
})

it('calls a sealed thing that is not a document damaged', async () => {
  const bad = await seal(base, { version: 1, secret: 'x' } as unknown as Doc)
  await expect(open(base, bad)).rejects.toThrow(DamagedError)
})

it('never repeats the code in an error', async () => {
  const error = await keysFrom(code.slice(0, -1)).catch((e: Error) => e)
  expect(String((error as Error).message)).not.toContain('7M4QK')
})

// Made once by this version. It must open in every later one.
it('still opens the stored sample file', async () => {
  const sample = readFileSync(new URL('./sample-v1.json', import.meta.url), 'utf8')
  expect(await open(base, sample)).toEqual(doc)
  expect(token).toBe('IuZLBpzuaNwaGiU6vlbC5e7XOUhH-Ncpvue7_BwoGN4')
})
