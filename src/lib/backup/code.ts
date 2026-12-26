// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

// The recovery code: 25 characters of Crockford base32, 125 random bits, shown in groups of five.
const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'

export const formatCode = (values: Uint8Array): string =>
  Array.from(values, (v) => ALPHABET[v])
    .join('')
    .match(/.{5}/g)!
    .join('-')

// 256 is a multiple of 32, so keeping five bits of a random byte favours no character.
export const newCode = (): string => formatCode(crypto.getRandomValues(new Uint8Array(25)).map((b) => b & 31))

// The 25 values, or null. Forgives case, spaces, any kind of dash, O for 0 and I or L for 1.
export function parseCode(text: string): Uint8Array<ArrayBuffer> | null {
  const typed = text
    .replace(/[\s\p{Pd}]/gu, '')
    .toUpperCase()
    .replaceAll('O', '0')
    .replace(/[IL]/g, '1')
  const values = Array.from(typed, (c) => ALPHABET.indexOf(c))
  return values.length === 25 && !values.includes(-1) ? Uint8Array.from(values) : null
}
