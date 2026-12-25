// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { confirmCode, setUpBackup } from './backup/client.ts'
import { load, meta, wipe } from './data/db.ts'
import { gate } from './gate.svelte.ts'

beforeEach(async () => {
  await load().catch(() => {}) // creates the stores
  await wipe()
  gate.go('how')
})

const started = () => meta.get('started')

describe('finish', () => {
  it('goes to the code step while no code is stored, as after a restore that could not store one', async () => {
    await gate.finish()
    expect([gate.step, await started()]).toEqual(['code', undefined])
  })

  it('stays there until she has typed the code', async () => {
    const code = await setUpBackup()
    await gate.finish()
    expect([gate.step, await started()]).toEqual(['code', undefined])
    vi.stubGlobal('fetch', async () => new Response(null, { status: 404 }))
    await confirmCode(code)
    await gate.finish()
    expect([gate.step, await started()]).toEqual([null, true])
    vi.unstubAllGlobals()
  })
})
