// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

// Every test gets a server of its own, a fixed day and an installed app. Afterwards it fails on any error in the
// console, which is where a broken content policy shows, and on any request to another origin. Made-up data only.
import { readdirSync } from 'node:fs'
import { join } from 'node:path'
import { type BrowserContext, expect, type Page, test as base } from '@playwright/test'
import type { Doc } from '../src/lib/cycle/types.ts'
import { startServer } from './server.ts'

export { expect }

export const TODAY = '2026-12-10'

export const test = base.extend<{
  server: Awaited<ReturnType<typeof startServer>>
  watch: (c: BrowserContext) => Promise<void>
  // Console errors a test brings about on purpose.
  expected: RegExp[]
}>({
  // eslint-disable-next-line no-empty-pattern
  expected: async ({}, use) => use([]),
  // eslint-disable-next-line no-empty-pattern -- Playwright reads the pattern to know what a fixture needs
  server: async ({}, use) => {
    const server = await startServer()
    await use(server)
    await server.dispose()
  },
  baseURL: async ({ server }, use) => use(server.url),
  watch: [
    async ({ server, expected }, use) => {
      const problems: string[] = []
      await use(async (context) => {
        await context.clock.setFixedTime(new Date(`${TODAY}T09:41:00`))
        // Without it an iPhone is told to add the app to its home screen first.
        await context.addInitScript(() => Object.defineProperty(navigator, 'standalone', { value: true, configurable: true }))
        context.on('request', (request) => {
          const url = request.url()
          if (!url.startsWith(server.url) && !/^(data|blob):/.test(url)) problems.push(`request to ${url}`)
        })
        context.on('console', (message) => {
          if (!['error', 'warning'].includes(message.type())) return
          // What an unreachable server looks like, in either browser.
          if (/Failed to load resource|Could not connect|network connection was lost/i.test(message.text())) return
          problems.push(message.text())
        })
        context.on('weberror', (error) => problems.push(error.error().message))
      })
      expect(problems.filter((p) => !expected.some((e) => e.test(p)))).toEqual([])
    },
    { auto: true },
  ],
  context: async ({ context, watch }, use) => {
    await watch(context)
    await use(context)
  },
})

export const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
export const link = (page: Page, name: string) => page.getByRole('link', { name, exact: true })

// The app ignores a second tap on a changing button for half a second. Nothing on screen says when that is over.
export const pastSecondTap = (page: Page) => page.waitForTimeout(600)

// Reads the database directly: what is on the disk, not what the screen says.
export const stored = <T = Doc>(page: Page, key = 'current', store: 'doc' | 'meta' = 'doc') =>
  page.evaluate(
    async ([key, store]) => {
      const db = await new Promise<IDBDatabase>((done) => {
        const open = indexedDB.open('ovary-action')
        open.onsuccess = () => done(open.result)
      })
      const value = await new Promise((done) => {
        const get = db.transaction(store!).objectStore(store!).get(key!)
        get.onsuccess = () => done(get.result)
      })
      db.close()
      return value
    },
    [key, store],
  ) as Promise<T>

// Writes as another tab would, past the app.
export const put = (page: Page, entries: { doc?: object; meta?: Record<string, unknown> }) =>
  page.evaluate(async ({ doc, meta }) => {
    const db = await new Promise<IDBDatabase>((done) => {
      const open = indexedDB.open('ovary-action')
      open.onsuccess = () => done(open.result)
    })
    const tx = db.transaction(['doc', 'meta'], 'readwrite')
    if (doc) tx.objectStore('doc').put(doc, 'current')
    for (const [key, value] of Object.entries(meta ?? {})) tx.objectStore('meta').put(value, key)
    await new Promise((done) => (tx.oncomplete = done))
    db.close()
  }, entries)

// A phone that has been through first start, on the calendar.
export async function seed(page: Page, doc: Doc) {
  await page.goto('/')
  // The language step: the database exists by now.
  await button(page, 'Polski').waitFor()
  await put(page, { doc, meta: { started: true } })
  await page.goto('/')
  await page.locator('.grid').waitFor()
}

// Until the whole app is on the phone and this page is served from it.
export async function installed(page: Page) {
  await page.evaluate(() => navigator.serviceWorker.ready)
  // A page that was loading while the worker took over is not claimed by WebKit. The next opening is.
  if (await page.evaluate(() => !navigator.serviceWorker.controller)) await page.reload()
  await page.waitForFunction(() => !!navigator.serviceWorker.controller)
}

export const cached = (page: Page) =>
  page.evaluate(async () => {
    const out: Record<string, string[]> = {}
    for (const name of await caches.keys())
      out[name] = (await (await caches.open(name)).keys()).map((r) => new URL(r.url).pathname)
    return out
  })

// Icons and the manifest: they come along under their own names.
export const statics = readdirSync('static', { recursive: true, withFileTypes: true })
  .filter((f) => f.isFile())
  .map((f) => join(f.parentPath, f.name).slice('static'.length))

// Nothing but what the build made and what the worker remembers about versions.
export async function expectNoEntriesCached(page: Page) {
  const paths = Object.values(await cached(page)).flat()
  const own = ['/', '/files', '/chosen', '/failed', '/stuck', ...statics]
  expect(paths.filter((p) => !own.includes(p) && !p.startsWith('/_app/immutable/'))).toEqual([])
}
