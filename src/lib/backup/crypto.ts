// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

// The sealed file. The server never sees a key: it gets these files and a token derived from the code.
// Changing anything here would lock users out of older backups: add a new `v` instead.
import { z } from 'zod'
import type { Doc } from '../cycle/types.ts'
import { migrate, NewerDataError } from '../data/migrate.ts'
import { parseCode } from './code.ts'

const FORMAT = 'ovary-action-backup'
const V = 1
const BLOCK = 64 * 1024

export class WrongCodeError extends Error {
  override name = 'WrongCodeError'
  constructor() {
    super('this code does not open the backup')
  }
}

export class DamagedError extends Error {
  override name = 'DamagedError'
  constructor() {
    super('the backup is damaged')
  }
}

// Also what the server accepts, so nothing unencrypted is stored by accident.
export const sealedSchema = z.strictObject({
  format: z.literal(FORMAT),
  v: z.literal(V),
  salt: z.base64().length(24),
  iv: z.base64().length(16),
  data: z.base64().min(1),
})

const utf8 = (text: string) => new TextEncoder().encode(text)
const toBase64 = (bytes: Uint8Array) => btoa(Array.from(bytes, (b) => String.fromCharCode(b)).join(''))
const fromBase64 = (text: string) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0))

const hkdf = (salt: Uint8Array<ArrayBuffer>, info: string) => ({
  name: 'HKDF',
  hash: 'SHA-256',
  salt,
  info: utf8(info),
})

export async function keysFrom(code: string): Promise<{ base: CryptoKey; token: string }> {
  const secret = parseCode(code)
  if (!secret) throw new WrongCodeError()
  const base = await crypto.subtle.importKey('raw', secret, 'HKDF', false, ['deriveKey', 'deriveBits'])
  const bits = await crypto.subtle.deriveBits(hkdf(new Uint8Array(), 'ovary-action access v1'), base, 256)
  const token = toBase64(new Uint8Array(bits)).replaceAll('+', '-').replaceAll('/', '_').replace('=', '')
  return { base, token }
}

const fileKey = (base: CryptoKey, salt: Uint8Array<ArrayBuffer>) =>
  crypto.subtle.deriveKey(hkdf(salt, 'ovary-action backup v1'), base, { name: 'AES-GCM', length: 256 }, false, [
    'encrypt',
    'decrypt',
  ])

const gcm = (iv: Uint8Array<ArrayBuffer>) => ({ name: 'AES-GCM', iv, additionalData: utf8(`${FORMAT} ${V}`) })

export async function seal(base: CryptoKey, doc: Doc): Promise<string> {
  const json = utf8(JSON.stringify(doc))
  // Padded, so the size says little about how much has been written.
  const plain = new Uint8Array(Math.ceil(json.length / BLOCK) * BLOCK).fill(32)
  plain.set(json)
  const salt = crypto.getRandomValues(new Uint8Array(16))
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const data = await crypto.subtle.encrypt(gcm(iv), await fileKey(base, salt), plain)
  return JSON.stringify({
    format: FORMAT,
    v: V,
    salt: toBase64(salt),
    iv: toBase64(iv),
    data: toBase64(new Uint8Array(data)),
  })
}

function parse(text: string): unknown {
  try {
    return JSON.parse(text)
  } catch {
    // The parser's message quotes the text, so it is not passed on.
    throw new DamagedError()
  }
}

export async function open(base: CryptoKey, text: string): Promise<Doc> {
  const raw = parse(text) as { format?: unknown; v?: unknown } | null
  if (raw?.format === FORMAT && Number(raw.v) > V) throw new NewerDataError()
  const file = sealedSchema.safeParse(raw)
  if (!file.success) throw new DamagedError()
  const { salt, iv, data } = file.data
  let plain: ArrayBuffer
  try {
    plain = await crypto.subtle.decrypt(gcm(fromBase64(iv)), await fileKey(base, fromBase64(salt)), fromBase64(data))
  } catch {
    // AES-GCM cannot tell a wrong key from a changed file.
    throw new WrongCodeError()
  }
  const doc = parse(new TextDecoder().decode(plain))
  try {
    return migrate(doc)
  } catch (e) {
    throw e instanceof NewerDataError ? e : new DamagedError()
  }
}
