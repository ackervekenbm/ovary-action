// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

// The app opens from here, online or not. Only what the build made is ever stored, all of it while installing,
// so nothing of hers can end up in Cache Storage.
//
// The browser would put a new worker in charge by itself once the app is closed. So which version she gets is
// not the worker's: it is the one she last chose, and only her "Update" changes it. Pages of one version talk to
// workers of another, so the messages below keep their meaning.
import { version } from '$app/env'
import { assets, immutable } from '$app/manifest'
import { self } from '$app/service-worker'

const PREFIX = 'ovary-action-'
const OWN = `${PREFIX}${version}`
// Holds the name of the chosen version's cache.
const CHOICE = `${PREFIX}choice`
// One page starts every route. It is kept with its headers, so its nonce still matches its policy.
const SHELL = '/'
const FILES = [...immutable, ...assets].map((file) => new URL(file.path, self.registration.scope).pathname)

async function chosen(): Promise<string | undefined> {
  const name = await (await (await caches.open(CHOICE)).match('/chosen'))?.text()
  // The browser may have thrown the version itself away.
  return name && (await caches.has(name)) ? name : undefined
}
const choose = async () => (await caches.open(CHOICE)).put('/chosen', new Response(OWN))

// All of it or nothing: a failure here leaves the old version in charge.
async function install(): Promise<void> {
  const cache = await caches.open(OWN)
  try {
    const shell = await fetch(SHELL, { cache: 'reload' })
    // The server may have been updated since this worker was fetched: its page must be of this version.
    const ours = (await shell.clone().text()).includes(`"${version}"`)
    if (!shell.ok || shell.redirected || !ours) throw new Error('not the page of this version')
    await cache.addAll(FILES)
    await cache.put(SHELL, shell)
    if (!(await chosen())) await choose()
  } catch (e) {
    await caches.delete(OWN)
    throw e
  }
}

// From the chosen version; a page of another one finds its own hashed files in the rest.
async function cached(request: Request, path: string): Promise<Response> {
  const current = await caches.open((await chosen()) ?? OWN)
  const match = { ignoreVary: true }
  return (await current.match(path, match)) ?? (await caches.match(path, match)) ?? fetch(request)
}

async function use(): Promise<void> {
  await choose()
  await self.skipWaiting()
  for (const client of await self.clients.matchAll({ type: 'window', includeUncontrolled: true }))
    client.postMessage('reload')
}

// Old versions go once a single page is left, and it has just started, so it runs the chosen one.
async function clean(): Promise<void> {
  const { installing, waiting } = self.registration
  if (installing || waiting) return
  if ((await self.clients.matchAll({ type: 'window', includeUncontrolled: true })).length > 1) return
  const keep = [OWN, CHOICE, await chosen()]
  for (const name of await caches.keys())
    if (name.startsWith(PREFIX) && !keep.includes(name)) await caches.delete(name)
}

self.addEventListener('install', (event) => event.waitUntil(install()))
// From the first visit on, so that going offline right after it works.
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()))

self.addEventListener('message', (event) => {
  if (event.data === 'version') event.ports[0]?.postMessage(version)
  if (event.data === 'use') event.waitUntil(use())
  if (event.data === 'clean') event.waitUntil(clean())
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== self.location.origin) return
  // Backups and health are about the server, so only the server answers.
  if (url.pathname.startsWith('/api/') || url.pathname === '/healthz') return
  if (FILES.includes(url.pathname)) event.respondWith(cached(request, url.pathname))
  else if (request.mode === 'navigate') event.respondWith(cached(request, SHELL))
})
