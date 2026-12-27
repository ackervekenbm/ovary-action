// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

// A real release has other file names. The running app must stay whole, whatever the server has by then.
import type { Page } from '@playwright/test'
import { readdirSync } from 'node:fs'
import { demoDoc } from '../src/lib/data/demo.ts'
import { comeBack, download, ready, reopen, running, type Server, workers } from './app.ts'
import { button, cached, expect, installed, put, seed, stored, test } from './fixtures.ts'

test('the other releases share no file name with this one', () => {
  const names = (build: string) =>
    ['entry', 'nodes', 'assets'].flatMap((dir) =>
      readdirSync(`${build}/client/_app/immutable/${dir}`).filter((f) => /^(app\..*js|\d+\..*(js|css))$/.test(f)),
    )
  const here = names('build')
  expect(here.length).toBeGreaterThan(10)
  for (const release of ['next', 'third', 'broken', 'broken2']) {
    const there = names(`.e2e/${release}`)
    expect(there.filter((f) => here.includes(f))).toEqual([])
  }
})

for (const releases of [['next'], ['next', 'third']] as const)
  test(`with ${releases.length} newer release(s) downloaded, reopening without a tap gives the old app`, async ({
    page,
    context,
    server,
  }) => {
    await seed(page, demoDoc())
    await installed(page)
    const old = await running(page)
    for (const release of releases) await download(page, server, release)

    for (const offline of [false, true]) {
      if (offline) server.down()
      page = await reopen(context, page)
      await expect(page.locator('.grid')).toBeVisible()
      expect(await running(page)).toBe(old)
      await expect(ready(page)).toBeVisible()
      for (const route of ['/insights', '/settings', '/log']) {
        await page.goto(route)
        await expect(page.locator('main h1')).toBeVisible()
      }
      await page.goto('/')
      await comeBack(page)
    }
  })

// Longer than the page waits before it says that nothing showed.
const pastStuck = (page: Page) => page.waitForTimeout(6000)
const remembered = <T>(page: Page, key: string) =>
  page.evaluate(async (k) => (await (await caches.open('ovary-action-choice')).match(`/${k}`))?.json(), key) as Promise<T>
const grid = (page: Page) => page.locator('.grid')

// Updated, by a tap on "Update", to a release that cannot start.
async function breakIt(page: Page, server: Server, release: 'broken' | 'broken2' = 'broken') {
  const old = await running(page)
  await download(page, server, release)
  await button(page, 'Update').click()
  // It shows nothing, or SvelteKit's bare "500" in place of the whole document, so there is no version to read on it.
  await expect(grid(page)).toBeHidden()
  return old
}

test('a release that cannot start gives way to the fixed one after two openings', async ({
  page,
  context,
  server,
  expected,
}) => {
  expected.push(/broken release|module script|dynamically imported/)
  await seed(page, demoDoc())
  await installed(page)
  const old = await breakIt(page, server)
  // The fix is on the server: the browser fetches it while the broken one is opened.
  await server.upgrade('next')
  await expect(grid(page)).toBeHidden()
  await pastStuck(page)
  await expect.poll(() => remembered(page, 'stuck')).toBe(1)
  page = await reopen(context, page)
  // It must not reload itself now that the server has something newer.
  let loads = 0
  page.on('load', () => loads++)
  await expect(grid(page)).toBeHidden()
  await pastStuck(page)
  expect(loads).toBeLessThanOrEqual(1)
  await expect.poll(() => remembered(page, 'failed')).toBeTruthy()

  server.down()
  page = await reopen(context, page)
  await expect(grid(page)).toBeVisible()
  expect(await running(page)).not.toBe(old)
  // The broken one is not offered again.
  await comeBack(page)
  await page.waitForTimeout(500)
  await expect(ready(page)).toBeHidden()
})

test('openings closed at once, and two tabs, do not count, and with no fix the old version returns', async ({
  page,
  context,
  server,
  expected,
}) => {
  test.slow()
  expected.push(/broken release|module script|dynamically imported/)
  await seed(page, demoDoc())
  await installed(page)
  const old = await breakIt(page, server)
  const broken = await remembered(page, 'chosen')
  expect(broken).not.toBe(`ovary-action-${old}`)
  for (let i = 0; i < 3; i++) page = await reopen(context, page)
  const other = await context.newPage()
  await other.goto('/')
  await pastStuck(page)
  expect(await remembered(page, 'chosen')).toBe(broken)
  expect((await remembered<number>(page, 'stuck')) ?? 0).toBe(0)
  await other.close()

  for (let i = 0; i < 2; i++) {
    page = await reopen(context, page)
    await pastStuck(page)
  }
  page = await reopen(context, page)
  await expect(grid(page)).toBeVisible()
  expect(await running(page)).toBe(old)
})

test('two releases in a row that cannot start both give way to the good one, which stays', async ({
  page,
  context,
  server,
  expected,
}) => {
  // Seven openings are left on screen until they count.
  test.slow()
  expected.push(/broken release|module script|dynamically imported/)
  await seed(page, demoDoc())
  await installed(page)
  const good = await running(page)
  for (const release of ['broken', 'broken2'] as const) {
    await breakIt(page, server, release)
    // Two openings that show nothing.
    await pastStuck(page)
    await expect.poll(() => remembered(page, 'stuck')).toBe(1)
    page = await reopen(context, page)
    await pastStuck(page)
    await expect.poll(() => remembered(page, 'chosen')).toBe(`ovary-action-${good}`)
    page = await reopen(context, page)
    await expect(grid(page)).toBeVisible()
    expect(await running(page)).toBe(good)
  }
  // It stays, and neither broken one is offered.
  await comeBack(page)
  await pastStuck(page)
  page = await reopen(context, page)
  await expect(grid(page)).toBeVisible()
  expect(await running(page)).toBe(good)
  await expect(ready(page)).toBeHidden()

  await download(page, server, 'next')
  await button(page, 'Update').click()
  await expect.poll(() => running(page).catch(() => good)).not.toBe(good)
  await expect(grid(page)).toBeVisible()
})

test("the app's own message that the entries cannot be opened counts as a start", async ({ page, context, server }) => {
  await seed(page, demoDoc())
  await installed(page)
  const old = await running(page)
  await download(page, server, 'next')
  await put(page, { doc: { ...demoDoc(), version: 99 } })
  for (let i = 0; i < 3; i++) {
    page = await reopen(context, page)
    await expect(page.getByRole('alert')).toContainText('newer version')
    if (i < 2) await pastStuck(page)
  }
  expect(await running(page)).toBe(old)
  expect((await remembered<number>(page, 'stuck')) ?? 0).toBe(0)
})

for (const what of ['login', 'down'] as const)
  test(`a release whose scripts answer "${what}" is not kept, and is taken once they are right`, async ({
    page,
    server,
  }) => {
    await seed(page, demoDoc())
    await installed(page)
    const old = await running(page)
    await server.upgrade('next')
    let asked = 0
    server.set((path) => (/\/nodes\/.*\.js$/.test(path) ? (asked++, what) : 'pass'))
    await comeBack(page)
    await expect.poll(() => asked).toBeGreaterThan(0)
    await expect.poll(() => workers(page)).toEqual({ installing: false, waiting: false })
    await expect(ready(page)).toBeHidden()
    expect(Object.keys(await cached(page)).filter((n) => /\d/.test(n))).toEqual([`ovary-action-${old}`])

    server.set()
    await comeBack(page)
    await button(page, 'Update').click()
    await expect.poll(() => running(page).catch(() => old)).not.toBe(old)
    server.down()
    await page.reload()
    await expect(grid(page)).toBeVisible()
  })

test('a page of another release than the worker is not kept with it', async ({ page, server }) => {
  await seed(page, demoDoc())
  await installed(page)
  const next = await server.start('next')
  let fetched = false
  // The new release answers for all but the page, which is still the old one.
  server.set((path) => (path === '/' ? 'pass' : ((fetched ||= path === '/service-worker.js'), next)))
  await comeBack(page)
  await expect.poll(() => fetched).toBe(true)
  await page.waitForTimeout(1000)
  await expect.poll(() => workers(page)).toEqual({ installing: false, waiting: false })
  await expect(ready(page)).toBeHidden()
})

for (const release of [undefined, 'next'] as const)
  test(`a thrown away cache is filled again${release ? ', by a newer release if that is all there is' : ''}`, async ({
    page,
    context,
    server,
    expected,
  }) => {
    // An old screen cannot be loaded from a server that no longer has it.
    expected.push(/module script|dynamically imported/)
    await seed(page, demoDoc())
    await installed(page)
    if (release) await server.upgrade(release)
    await page.evaluate(async () => {
      for (const name of await caches.keys()) await caches.delete(name)
    })
    page = await reopen(context, page)
    await expect(grid(page)).toBeVisible()
    // Seventy files again, which on a busy machine can take well over the usual 5 seconds.
    const filled = async () => Object.entries(await cached(page)).some(([n, p]) => /\d/.test(n) && p.includes('/'))
    await expect.poll(filled, { timeout: 20_000 }).toBe(true)
    await expect.poll(() => remembered(page, 'chosen'), { timeout: 20_000 }).toBeTruthy()
    await page.waitForTimeout(500)
    server.down()
    page = await reopen(context, page)
    await expect(grid(page)).toBeVisible()
    await page.goto('/insights')
    await expect(page.locator('main h1')).toBeVisible()
  })

for (const updating of [false, true])
  test(`${updating ? 'an update' : 'the first install'} cut off by closing the app is done at the next opening`, async ({
    page,
    context,
    server,
  }) => {
    if (updating) {
      await seed(page, demoDoc())
      await installed(page)
      await server.upgrade('next')
    }
    let held = 0
    server.set((path) => (/\/nodes\/3\..*\.js$/.test(path) ? (held++, 'hang') : 'pass'))
    if (updating) await comeBack(page)
    else await page.goto('/')
    await expect.poll(() => held).toBeGreaterThan(0)
    await page.close()
    server.set()

    page = await context.newPage()
    await page.goto('/')
    if (updating) {
      await expect(grid(page)).toBeVisible()
      // The check made on opening can coincide with the dying install; the next return then does it.
      await expect(async () => {
        await comeBack(page)
        await expect(ready(page)).toBeVisible({ timeout: 1000 })
      }).toPass()
      await button(page, 'Update').click()
      await expect(ready(page)).toBeHidden()
    } else await installed(page)
    server.down()
    await page.reload()
    await expect(updating ? grid(page) : button(page, 'Polski')).toBeVisible()
  })

test('Update while a backup is under way loses nothing', async ({ page, server }) => {
  await seed(page, demoDoc())
  await installed(page)
  const old = await running(page)
  await download(page, server, 'next')
  await page.goto('/settings/backup')
  await button(page, 'Show the code').click()
  await page.locator('.code').waitFor()
  let release = () => {}
  const held = new Promise<void>((done) => (release = done))
  let asked = false
  server.set((path) => (path.startsWith('/api/') ? ((asked = true), held) : 'pass'))
  await button(page, 'Back up now').click()
  await expect.poll(() => asked).toBe(true)
  const periods = (await stored(page)).periods
  await button(page, 'Update').click()
  await expect.poll(() => running(page).catch(() => old)).not.toBe(old)
  release()
  server.set()
  await button(page, 'Back up now').click()
  await expect(page.getByText('Backup saved and checked.')).toBeVisible()
  expect((await stored(page)).periods).toEqual(periods)
})

test('old versions are cleared only when a single page is left', async ({ page, context }) => {
  await seed(page, demoDoc())
  await installed(page)
  const other = await context.newPage()
  await other.goto('/')
  await expect(grid(other)).toBeVisible()
  // Both have started. Only now an old cache, so that whatever clears it comes after.
  await page.waitForTimeout(500)
  await page.evaluate(() => caches.open('ovary-action-1'))
  await other.reload()
  await expect(grid(other)).toBeVisible()
  await page.waitForTimeout(500)
  expect(await page.evaluate(() => caches.has('ovary-action-1'))).toBe(true)
  await other.close()
  await expect(async () => {
    await page.reload()
    await expect.poll(() => page.evaluate(() => caches.has('ovary-action-1')), { timeout: 1500 }).toBe(false)
  }).toPass()
})

test('when the copy cannot be saved, the app says so and can still update', async ({ page, server }) => {
  await seed(page, demoDoc())
  await installed(page)
  const old = await running(page)
  await download(page, server, 'next')
  await page.evaluate(() => {
    IDBObjectStore.prototype.put = () => {
      throw new DOMException('full', 'QuotaExceededError')
    }
  })
  await button(page, 'Update').click()
  await expect(page.getByText('A copy of your entries couldn’t be saved first.')).toBeVisible()
  expect(await running(page)).toBe(old)
  await button(page, 'Update anyway').click()
  await expect.poll(() => running(page).catch(() => old)).not.toBe(old)
})

test('an update the worker refuses leaves the button usable', async ({ page, server }) => {
  await seed(page, demoDoc())
  await installed(page)
  await download(page, server, 'next')
  await page.evaluate(async () => {
    const newest = (await caches.keys()).filter((n) => /\d/.test(n)).at(-1)!
    await (await caches.open(newest)).delete('/')
  })
  await button(page, 'Update').click()
  await expect(page.getByText('The update didn’t work.')).toBeVisible()
  await expect(button(page, 'Update')).toBeEnabled()
})

test('an opening during first start takes the new version by itself', async ({ page, context, server }) => {
  await page.goto('/')
  await installed(page)
  const old = await running(page)
  await server.upgrade('next')
  await comeBack(page)
  await expect.poll(async () => (await workers(page)).waiting).toBe(true)
  expect(await running(page)).toBe(old)

  page = await reopen(context, page)
  await expect.poll(() => running(page).catch(() => old)).not.toBe(old)
  await expect(button(page, 'Polski')).toBeVisible()
  await expect(ready(page)).toBeHidden()
})

test('an update offered during first start waits for a tap and keeps the step', async ({ page, server }) => {
  await page.goto('/')
  await installed(page)
  const old = await running(page)
  await button(page, 'English').click()
  await button(page, 'Start new').click()
  await button(page, 'Next').click()
  const title = page.getByRole('heading', { level: 1 })
  await expect(title).toHaveText('Your past periods')
  await download(page, server, 'next')
  expect(await running(page)).toBe(old)
  await button(page, 'Later').click()
  await expect(ready(page)).toBeHidden()

  await download(page, server, 'third')
  await button(page, 'Update').click()
  await expect.poll(() => running(page).catch(() => old)).not.toBe(old)
  await expect(title).toHaveText('Your past periods')
  await expect(ready(page)).toBeHidden()
})
