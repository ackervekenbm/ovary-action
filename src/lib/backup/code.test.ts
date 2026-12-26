// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

import { expect, it } from 'vitest'
import { formatCode, newCode, parseCode } from './code.ts'

it('makes five groups of five from the alphabet without I, L, O and U', () => {
  const codes = Array.from({ length: 200 }, newCode)
  for (const code of codes) expect(code).toMatch(/^([0-9A-HJKMNP-TV-Z]{5}-){4}[0-9A-HJKMNP-TV-Z]{5}$/)
  expect(new Set(codes).size).toBe(200)
  // Every symbol turns up.
  expect(new Set(codes.join('').replaceAll('-', '')).size).toBe(32)
})

it('reads a code back however it was pasted', () => {
  const code = '01ABC-DEFGH-JKMNP-QRSTV-WXYZ0'
  const bytes = parseCode(code)!
  expect(formatCode(bytes)).toBe(code)
  for (const typed of [
    'o1abc defgh jkmnp qrstv wxyzO',
    ' OIABCDEFGHJKMNPQRSTVWXYZ0\n',
    '0lABC–DEFGH—JKMNP‑QRSTV-WXYZ0',
  ])
    expect(parseCode(typed)).toEqual(bytes)
})

it.each(['', '01ABC', '01ABC-DEFGH-JKMNP-QRSTV-WXYZ', '01ABC-DEFGH-JKMNP-QRSTV-WXYZ00', 'U1ABC-DEFGH-JKMNP-QRSTV-WXYZ0', '!1ABC-DEFGH-JKMNP-QRSTV-WXYZ0'])(
  'refuses "%s"',
  (typed) => expect(parseCode(typed)).toBeNull(),
)
