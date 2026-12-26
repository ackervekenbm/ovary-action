// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

// The app opens from here, online or not. Only what the build made is ever stored, so nothing of hers can end
// up in Cache Storage.
//
// The browser puts a new worker in charge by itself once the app is closed, so which version she gets is not the
// worker's: it is the one recorded as chosen. It changes when she taps "Update", or when the chosen one twice in
// a row fails to start. Pages of one release talk to workers of another, so the messages keep their meaning.
import { version } from '$app/env'
import { assets, immutable } from '$app/manifest'
import { self } from '$app/service-worker'

const PREFIX = 'ovary-action-'
const OWN = `${PREFIX}${version}`
// Holds what is remembered between versions: `chosen`, `failed` and `stuck`.
const STATE = `${PREFIX}choice`
// One page starts every route. It is kept with its headers, so its nonce still matches its policy.
const SHELL = '/'
// In each version's cache, written last: what belongs to it.
const LIST = '/files'
const FILES = [...immutable, ...assets].map((file) => new URL(file.path, self.registration.scope).pathname)

async function read<T>(key: string): Promise<T | undefined> {
  return (await (await caches.open(STATE)).match(`/${key}`))?.json() as Promise<T | undefined>
}
const write = async (key: string, value: unknown) =>
  (await caches.open(STATE)).put(`/${key}`, Response.json(value))

// A version is only ever served or offered when its page and every one of its files are here.
async function complete(name: string | undefined): Promise<boolean> {
  if (!name || !(await caches.has(name))) return false
  const cache = await caches.open(name)
  const list = (await (await cache.match(LIST))?.json()) as string[] | undefined
  const here = new Set((await cache.keys()).map((request) => new URL(request.url).pathname))
  return !!list && [SHELL, ...list].every((path) => here.has(path))
}

// The versions that failed to start.
const failures = async () => (await read<string[]>('failed')) ?? []

// The complete version whose cache was made last, leaving out `skip`. A rollback to a version that still has its
// cache does not move it up.
async function newest(skip: (string | undefined)[] = []): Promise<string | undefined> {
  for (const name of (await caches.keys()).reverse())
    if (name.startsWith(PREFIX) && !skip.includes(name) && (await complete(name))) return name
}

// A failed version is still better than none.
const serving = async () => {
  const chosen = await read<string>('chosen')
  return (await complete(chosen)) ? chosen : ((await newest(await failures())) ?? newest())
}

// A broken server or proxy answers 200 too, and may have left such an answer in the browser's own cache.
async function get(path: string): Promise<Response> {
  const response = await fetch(path, { cache: 'no-cache' })
  const html = response.headers.get('content-type')?.startsWith('text/html')
  const empty = !(await response.clone().blob()).size
  if (!response.ok || response.redirected || empty || (html && path !== SHELL))
    throw new Error(`could not fetch ${path}`)
  return response
}

async function fill(): Promise<void> {
  const shell = await get(SHELL)
  // The server may have been updated since this worker was fetched: its page must be of this version.
  if (!(await shell.clone().text()).includes(`"${version}"`)) throw new Error('not the page of this version')
  const cache = await caches.open(OWN)
  await Promise.all(FILES.map(async (path) => cache.put(path, await get(path))))
  await cache.put(SHELL, shell)
  await cache.put(LIST, Response.json(FILES))
}

// All of it or nothing: a failure here leaves the old version in charge.
async function install(): Promise<void> {
  try {
    await fill()
  } catch (e) {
    // After a rollback this version may be here already, whole, and be the chosen one.
    if (!(await complete(OWN))) await caches.delete(OWN)
    throw e
  }
  if (!(await complete(await read('chosen')))) await write('chosen', OWN)
}

// From the caches, whichever version a file belongs to: an old page asks for files this worker never listed.
async function file(request: Request, path: string): Promise<Response> {
  // A hashed name has the same content in every version. Other files must come from the one being served.
  const cacheName = path.startsWith('/_app/immutable/') ? undefined : await serving()
  return (await caches.match(path, { cacheName, ignoreVary: true })) ?? fetch(request)
}

async function page(request: Request): Promise<Response> {
  const name = await serving()
  return (name && (await caches.match(SHELL, { cacheName: name, ignoreVary: true }))) || fetch(request)
}

// SvelteKit asks this when a screen fails to load, and reloads by itself if the answer is another version than the
// page's: over and over here, where the reload brings the same one back. Versions are changed by us only.
async function served(request: Request): Promise<Response> {
  const name = await serving()
  return name ? Response.json({ version: name.slice(PREFIX.length) }) : fetch(request)
}

const windows = () => self.clients.matchAll({ type: 'window', includeUncontrolled: true })

// The app reports that its first screen is up.
async function started(): Promise<void> {
  await write('stuck', 0)
  // What the browser threw away is fetched again, or a complete newer version takes its place.
  if (!(await complete(await read('chosen')))) {
    if (!(await complete(OWN))) await fill().catch(() => {})
    const name = await serving()
    if (name) await write('chosen', name)
  }
  // Old versions go once a single page is left, and it has just started, so it runs the chosen one.
  const names = await caches.keys()
  const keep = [OWN, STATE, await read('chosen')]
  if ((await windows()).length > 1) return
  // Looked at last: a version being installed now must keep its cache.
  if (self.registration.installing || self.registration.waiting) return
  for (const name of names) if (name.startsWith(PREFIX) && !keep.includes(name)) await caches.delete(name)
  // A version that is gone is tried afresh if it ever comes again.
  const left = await caches.keys()
  await write('failed', (await failures()).filter((name) => left.includes(name)))
}

// A page has been on screen for seconds without starting. The second time in a row, a version that has not failed
// takes over, if there is one.
async function stuck(): Promise<void> {
  // Two tabs loading at once are not two openings.
  if ((await windows()).length > 1) return
  const count = ((await read<number>('stuck')) ?? 0) + 1
  const current = await serving()
  const failed = await failures()
  const other = count > 1 ? await newest([...failed, current]) : undefined
  if (other) {
    await write('failed', [...failed, current])
    await write('chosen', other)
  }
  await write('stuck', other ? 0 : count)
}

// Her tap on "Update". False if this version is not all here.
async function use(): Promise<boolean> {
  if (!(await complete(OWN))) return false
  await write('chosen', OWN)
  await write('stuck', 0)
  await self.skipWaiting()
  for (const client of await windows()) client.postMessage('reload')
  return true
}

// What a page may offer her: not an incomplete version, nor one that failed to start.
const offer = async () => ((await complete(OWN)) && !(await failures()).includes(OWN) ? version : undefined)

self.addEventListener('install', (event) => event.waitUntil(install()))
// From the first visit on, so that going offline right after it works.
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()))

self.addEventListener('message', (event) => {
  const answer = (job: Promise<unknown>) =>
    event.waitUntil(job.catch(() => undefined).then((value) => event.ports[0]?.postMessage(value)))
  if (event.data === 'version') answer(offer())
  if (event.data === 'use') answer(use())
  if (event.data === 'started') event.waitUntil(started())
  if (event.data === 'stuck') event.waitUntil(stuck())
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== self.location.origin) return
  // Backups and health are about the server, so only the server answers.
  if (url.pathname.startsWith('/api/') || url.pathname === '/healthz') return
  if (url.pathname === '/_app/version.json') event.respondWith(served(request))
  else if (url.pathname.startsWith('/_app/immutable/') || FILES.includes(url.pathname))
    event.respondWith(file(request, url.pathname))
  else if (request.mode === 'navigate') event.respondWith(page(request))
})
