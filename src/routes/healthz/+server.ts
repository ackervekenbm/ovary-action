// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

import { accessSync, constants, mkdirSync } from 'node:fs'
import { text } from '@sveltejs/kit'
import { env } from '#lib/server/env.ts'
import type { RequestHandler } from './$types'

export const GET: RequestHandler = () => {
  const dir = env('DATA_DIR', 'data')
  try {
    mkdirSync(dir, { recursive: true })
    accessSync(dir, constants.W_OK)
    return text('ok')
  } catch (err) {
    console.error('health check failed:', err)
    return text('data folder not writable', { status: 503 })
  }
}
