// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

import type { Page } from '@playwright/test'
import { demoDoc } from '../src/lib/data/demo.ts'
import { button, cached, expect, installed, pastSecondTap, seed, stored, TODAY, test } from './fixtures.ts'

// The version of the page on screen, from its own boot script.
const running = (page: Page) =>
  page.evaluate(() => [...document.scripts].map((s) => /version: "(\d+)"/.exec(s.text)?.[1]).find(Boolean)!)
const ready = (page: Page) => page.getByText('A new version is ready.')
// What happens when she comes back to the app.
const comeBack = (page: Page) => page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
const versions = async (page: Page) => Object.keys(await cached(page)).filter((n) => /\d/.test(n))

test('a new version waits for her tap, then every tab moves on with nothing lost', async ({ page, context, server }) => {
  await seed(page, demoDoc())
  await installed(page)
  const old = await running(page)
  expect(await versions(page)).toEqual([`ovary-action-${old}`])

  await server.upgrade()
  await comeBack(page)
  await expect(ready(page)).toBeVisible()
  await button(page, 'Later').click()
  await expect(ready(page)).toBeHidden()

  // Closing and opening is when the browser would switch by itself. It does not.
  await page.close()
  const calendar = await context.newPage()
  await calendar.goto('/')
  await expect(ready(calendar)).toBeVisible()
  expect(await running(calendar)).toBe(old)

  const log = await context.newPage()
  await log.goto('/log')
  await expect(ready(log)).toBeVisible()
  expect(await running(log)).toBe(old)
  let loads = 0
  calendar.on('load', () => loads++)
  log.on('load', () => loads++)
  const before = await stored(calendar)

  // A note that has not saved itself yet: its pause never ends.
  await log.evaluate(() => {
    const later = window.setTimeout.bind(window)
    window.setTimeout = ((job: TimerHandler, ms?: number) => (ms === 600 ? 0 : later(job, ms))) as typeof setTimeout
  })
  let asked = 0
  log.on('dialog', (dialog) => {
    asked++
    void dialog.accept()
  })
  await log.locator('textarea').fill('typed just before')
  expect((await stored(log)).days[TODAY]?.note).toBeUndefined()
  await button(calendar, 'Update').click()

  for (const tab of [calendar, log]) {
    await expect.poll(() => running(tab).catch(() => old)).not.toBe(old)
    await expect(tab.locator('.grid')).toBeVisible()
    await expect(ready(tab)).toBeHidden()
  }
  expect((await stored(calendar)).days[TODAY]?.note).toBe('typed just before')
  const copy = await stored(calendar, 'beforeUpdate')
  expect(copy.periods).toEqual(before.periods)
  // Once each, and not again.
  await pastSecondTap(calendar)
  expect(loads).toBe(2)
  // Stored before the reload, so the browser never had to ask her to stay.
  expect(asked).toBe(0)

  // The old version goes once a single page is left.
  await log.close()
  await calendar.reload()
  await expect.poll(() => versions(calendar)).toEqual([`ovary-action-${await running(calendar)}`])
})

test('first start is not interrupted', async ({ page, server }) => {
  await page.goto('/')
  await installed(page)
  await server.upgrade()
  await comeBack(page)
  await expect.poll(() => page.evaluate(async () => !!(await navigator.serviceWorker.getRegistration())!.waiting)).toBe(true)
  await expect(ready(page)).toBeHidden()
})

test('a new version that does not arrive whole is not offered', async ({ page, server }) => {
  await seed(page, demoDoc())
  await installed(page)
  const old = await running(page)

  await server.upgrade()
  server.set((path) => (path === '/' ? 'down' : 'pass'))
  const outcome = await page.evaluate(async () => {
    const registration = (await navigator.serviceWorker.getRegistration())!
    const end = new Promise<string>((done) =>
      registration.addEventListener('updatefound', () => {
        const worker = registration.installing!
        worker.addEventListener('statechange', () => done(worker.state))
      }),
    )
    await registration.update()
    return end
  })
  expect(outcome).toBe('redundant')
  await expect(ready(page)).toBeHidden()
  expect(await versions(page)).toEqual([`ovary-action-${old}`])

  server.down()
  await page.reload()
  await expect(page.locator('.grid')).toBeVisible()
  expect(await running(page)).toBe(old)
})
