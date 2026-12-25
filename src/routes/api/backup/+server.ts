// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

// Cross-site pages are no threat here: there is no cookie, they do not know the token, and sending an
// Authorization header needs a CORS preflight that is never approved. hooks.server.ts adds no-store.
import { json } from '@sveltejs/kit'
import { sealedSchema } from '#lib/backup/crypto.ts'
import { MismatchError, read, remove, SetsFullError, versions, write } from '#lib/server/vaults.ts'
import type { RequestHandler } from './$types'

const MAX_BYTES = 8 * 1024 * 1024

const empty = (status: number) => new Response(null, { status })
const etag = (id: string) => ({ etag: `"${id}"` })

// The token, or nothing. Every handler answers 401 without one, before looking at the disk.
const tokenOf = (request: Request) =>
  /^Bearer ([A-Za-z0-9_-]{43})$/.exec(request.headers.get('authorization') ?? '')?.[1]

function guard(handler: (token: string, event: Parameters<RequestHandler>[0]) => Promise<Response>): RequestHandler {
  return async (event) => {
    const token = tokenOf(event.request)
    if (!token) return empty(401)
    try {
      return await handler(token, event)
    } catch (e) {
      if (e instanceof MismatchError) return empty(412)
      if (e instanceof SetsFullError) {
        console.warn('backup: all 10 backup places are taken')
        return new Response('all 10 backup places are taken', { status: 507 })
      }
      // The code only: a message can hold a path, which names the set.
      const { code, status } = e as { code?: string; status?: number }
      if (status === 413) return empty(413) // adapter-node's own limit
      console.error('backup request failed:', code ?? (e as Error).name)
      return empty(code === 'ENOSPC' || code === 'EDQUOT' ? 507 : 500)
    }
  }
}

export const GET = guard(async (token, { url }) => {
  if (url.searchParams.has('versions')) {
    const all = await versions(token)
    return all.length ? json(all) : empty(404)
  }
  const found = await read(token, url.searchParams.get('version') ?? undefined)
  if (!found) return empty(404)
  return new Response(found.body, { headers: { 'content-type': 'application/json', ...etag(found.id) } })
})

// The body, or null if it is over the limit, whatever Content-Length says. The rest is read and dropped:
// stopping early resets the connection, and she would be told the server cannot be reached.
async function limited(request: Request): Promise<string | null> {
  const chunks: Uint8Array[] = []
  let size = 0
  for await (const chunk of request.body ?? []) {
    size += chunk.length
    if (size > MAX_BYTES) chunks.length = 0
    else chunks.push(chunk)
  }
  return size > MAX_BYTES ? null : Buffer.concat(chunks).toString('utf8')
}

function isSealed(body: string): boolean {
  try {
    return sealedSchema.safeParse(JSON.parse(body)).success
  } catch {
    return false
  }
}

export const PUT = guard(async (token, { request }) => {
  const match = /^"(\d{10}-\d{13})"$/.exec(request.headers.get('if-match') ?? '')?.[1]
  const expected = request.headers.get('if-none-match') === '*' ? null : match
  if (expected === undefined) return empty(412)
  const body = await limited(request)
  if (body === null) return empty(413)
  if (!isSealed(body)) return empty(400)
  const id = await write(token, body, expected)
  return json({ id }, { status: 201, headers: etag(id) })
})

export const DELETE = guard(async (token) => {
  await remove(token)
  return empty(204)
})
