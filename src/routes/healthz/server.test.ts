// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { GET } from './+server.ts'

let dir: string
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'healthz-'))
})
afterEach(() => {
  rmSync(dir, { recursive: true, force: true })
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
})

const get = () => GET({} as Parameters<typeof GET>[0])

it('says ok when the data folder can be written, creating it if needed', async () => {
  vi.stubEnv('DATA_DIR', join(dir, 'data'))
  const response = await get()
  expect(response.status).toBe(200)
  expect(await response.text()).toBe('ok')
})

it('answers 503 when it cannot', async () => {
  // A folder under a file can't exist, even for root.
  writeFileSync(join(dir, 'file'), '')
  vi.stubEnv('DATA_DIR', join(dir, 'file', 'data'))
  vi.spyOn(console, 'error').mockImplementation(() => {})
  expect((await get()).status).toBe(503)
})
