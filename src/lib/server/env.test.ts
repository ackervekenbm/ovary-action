// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

import { afterEach, expect, it, vi } from 'vitest'
import { env } from './env.ts'

afterEach(() => vi.unstubAllEnvs())

it('counts an empty setting as unset', () => {
  vi.stubEnv('DATA_DIR', '')
  expect(env('DATA_DIR', 'data')).toBe('data')
  vi.stubEnv('DATA_DIR', '/app/data')
  expect(env('DATA_DIR', 'data')).toBe('/app/data')
})
