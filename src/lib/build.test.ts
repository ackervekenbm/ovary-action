// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

import { expect, it } from 'vitest'
import { buildInfo } from './build.ts'

it('formats the build time in UTC, and leaves a local build blank', () => {
  expect(buildInfo('abc', '2026-12-24T23:30:00Z', 'o/r').time).toBe('24 December 2026 at 23:30 UTC')
  expect(buildInfo('dev', '', 'o/r')).toEqual({ sha: 'dev', time: '', repo: 'o/r' })
})

it('formats in the given language', () => {
  expect(buildInfo('abc', '2026-12-24T23:30:00Z', 'o/r', 'pl-PL').time).toBe('24 grudnia 2026 23:30 UTC')
})
