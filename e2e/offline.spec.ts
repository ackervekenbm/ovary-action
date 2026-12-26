// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

import { readdirSync } from 'node:fs'
import { join, relative } from 'node:path'
import { demoDoc } from '../src/lib/data/demo.ts'
import { button, cached, expect, expectNoEntriesCached, installed, seed, statics, stored, TODAY, test } from './fixtures.ts'

const files = (dir: string) =>
  readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((f) => f.isFile())
    .map((f) => '/' + relative(dir, join(f.parentPath, f.name)))
// From the source, so that a new screen cannot be forgotten here.
const routes = files('src/routes')
  .filter((f) => f.endsWith('/+page.svelte'))
  .map((f) => f.slice(0, -'/+page.svelte'.length) || '/')

test('with the home server gone, the app starts, saves and opens every screen', async ({ page, context, server }) => {
  await seed(page, demoDoc())
  await installed(page)
  server.down()

  await button(page, 'Log period').click()
  await expect.poll(async () => (await stored(page)).periods.at(-1)).toEqual({ start: TODAY })
  for (const route of routes) {
    const response = await page.goto(route)
    expect(response!.status(), route).toBe(200)
    await expect(page.locator('main h1').first(), route).toBeVisible()
    // First start is over, so it goes to the calendar.
    expect(new URL(page.url()).pathname).toBe(route === '/start' ? '/' : route)
  }
  await page.goto('/no/such/page')
  await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible()

  // As after a restart of the phone: nothing open, then the icon.
  await page.close()
  const again = await context.newPage()
  const response = await again.goto('/')
  await expect(button(again, 'Last day is today')).toBeVisible()
  // The kept page still has the policy and the nonce it came with.
  const nonce = await again.evaluate(() => document.querySelector<HTMLScriptElement>('script[nonce]')!.nonce)
  expect(nonce).not.toBe('')
  expect(response!.headers()['content-security-policy']).toContain(`'nonce-${nonce}'`)

  // Everything the build made is on the phone, and nothing from the server's own answers.
  const kept = Object.values(await cached(again)).flat()
  const built = files('build/client').filter((f) => f.startsWith('/_app/immutable/') && !/\.(br|gz)$/.test(f))
  expect([...built, ...statics].filter((f) => !kept.includes(f))).toEqual([])
  await expectNoEntriesCached(again)
  for (const path of ['/healthz', '/api/backup'])
    expect(await again.evaluate((p) => fetch(p).then(() => 'answered', () => 'unreachable'), path)).toBe('unreachable')
})

test('a server that never answers does not delay the start', async ({ page, context, server }) => {
  await seed(page, demoDoc())
  await installed(page)
  server.set(() => 'hang')
  await page.close()
  const again = await context.newPage()
  await again.goto('/', { timeout: 3000 })
  await expect(again.locator('.grid')).toBeVisible({ timeout: 3000 })
  // Coming back to it asks for a new version, which hangs too.
  await again.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
  await again.goto('/insights', { timeout: 3000 })
  await expect(again.locator('h1')).toBeVisible({ timeout: 3000 })
  server.set()
})

test('a half-downloaded app is not kept', async ({ page, server }) => {
  // One file of one screen (About), which the first page does not load itself.
  const last = files('build/client').filter((f) => /\/nodes\/3\..*\.js$/.test(f))[0]!
  let refused = 0
  server.set((path) => (path === last ? (refused++, 'down') : 'pass'))
  await page.goto('/')
  await expect(button(page, 'Polski')).toBeVisible()
  await expect.poll(() => refused).toBeGreaterThan(0)
  await expect
    .poll(() => page.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length), { timeout: 15_000 })
    .toBe(0)
  expect(Object.keys(await cached(page)).filter((n) => /\d/.test(n))).toEqual([])

  server.set()
  await page.reload()
  await installed(page)
})

test('over plain http the app warns, at first start and on the backup page', async ({ page }) => {
  // The test server is on localhost, which counts as secure.
  await page.addInitScript(() => Object.defineProperty(window, 'isSecureContext', { value: false }))
  const told = page.getByRole('alert').filter({ hasText: 'it needs https' })
  await page.goto('/')
  await expect(told).toBeVisible()
  await seed(page, demoDoc())
  await page.goto('/settings/backup')
  await expect(told).toBeVisible()
})
