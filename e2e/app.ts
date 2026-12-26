// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

// What the update tests do with a running app.
import type { BrowserContext, Page } from '@playwright/test'
import { expect } from './fixtures.ts'
import type { Release, startServer } from './server.ts'

export type Server = Awaited<ReturnType<typeof startServer>>

// The version of the page on screen, from its own boot script.
export const running = (page: Page) =>
  page.evaluate(() => [...document.scripts].map((s) => /version: "(\d+)"/.exec(s.text)?.[1]).find(Boolean)!)
export const ready = (page: Page) => page.getByText('A new version is ready.')
// What happens when she comes back to the app.
export const comeBack = (page: Page) => page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))

export const workers = (page: Page) =>
  page.evaluate(async () => {
    const registration = await navigator.serviceWorker.getRegistration()
    return { installing: !!registration?.installing, waiting: !!registration?.waiting }
  })

// The server gets a release and the app fetches it, all of it.
export async function download(page: Page, server: Server, release: Release) {
  await server.upgrade(release)
  const before = await page.evaluate(async () => (await caches.keys()).length)
  await comeBack(page)
  await expect.poll(() => page.evaluate(async () => (await caches.keys()).length)).toBeGreaterThan(before)
  // All of it: closing in the middle of an install is another test's business.
  await expect.poll(async () => (await workers(page)).installing).toBe(false)
  await expect(ready(page)).toBeVisible()
}

// As closing the app and tapping its icon.
export async function reopen(context: BrowserContext, page: Page): Promise<Page> {
  await page.close()
  const again = await context.newPage()
  await again.goto('/')
  return again
}
