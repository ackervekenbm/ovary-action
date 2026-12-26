// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

import type { Handle } from '@sveltejs/kit/hooks'
import { env } from '#lib/server/env.ts'
import { isAllowedHost } from '#lib/server/guard.ts'

export const handle: Handle = async ({ event, resolve }) => {
  const response = isAllowedHost(event.request.headers.get('host') ?? '', env('ORIGIN', ''))
    ? await resolve(event)
    : new Response('Unknown host name. Set ORIGIN to the address you open Ovary Action with.', { status: 403 })
  // No other site may show these pages in a frame and have its visitor tap buttons in them.
  response.headers.set('x-frame-options', 'DENY')
  response.headers.set('referrer-policy', 'no-referrer')
  response.headers.set('x-content-type-options', 'nosniff')
  // Backups are never cached, nor is any answer about them.
  if (new URL(event.request.url).pathname.startsWith('/api/')) response.headers.set('cache-control', 'no-store')
  return response
}
