// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

// Where focus lands and what is said after an action, errors tied to their field, and marks that stay apart.
import type { Locator, Page } from '@playwright/test'
import { demoDoc } from '../src/lib/data/demo.ts'
import { comeBack, ready } from './app.ts'
import { button, expect, installed, pastSecondTap, put, seed, stored, test } from './fixtures.ts'

const heading = (page: Page) => page.locator('main h1')
const said = (page: Page) => page.locator('#announced')
// As with a keyboard or VoiceOver: the control has the focus when it is used.
const press = async (control: Locator) => {
  await control.focus()
  await control.press('Enter')
}
const csv = { name: 'periods.csv', mimeType: 'text/csv', buffer: Buffer.from('start;end\n2026-03-02;2026-03-06\n') }

test('pause: saving, ending, cancelling and removing move to the heading and say so', async ({ page }) => {
  await seed(page, demoDoc())
  await page.goto('/settings/pause')
  const add = button(page, 'Add a pause')

  await press(add)
  await press(button(page, 'Cancel'))
  await expect(heading(page)).toBeFocused()
  await expect(said(page)).toHaveText('')

  await press(add)
  // Begun earlier, so that ending it leaves a pause to remove.
  await page.getByLabel('From').fill('2026-12-01')
  await press(button(page, 'Pause'))
  await expect(heading(page)).toBeFocused()
  await expect(said(page)).toHaveText('Saved')

  await pastSecondTap(page)
  await press(button(page, 'End the pause'))
  await expect(heading(page)).toBeFocused()
  await expect(said(page)).toHaveText('Saved')

  await pastSecondTap(page)
  await page.getByRole('button', { name: /^Remove ?:/ }).click()
  await expect(page.getByText('Remove this pause?')).toBeFocused()
  await press(button(page, 'Cancel'))
  await expect(heading(page)).toBeFocused()

  await pastSecondTap(page)
  await page.getByRole('button', { name: /^Remove ?:/ }).click()
  await pastSecondTap(page)
  await press(button(page, 'Remove'))
  await expect(page.getByText('No pauses.')).toBeVisible()
  await expect(heading(page)).toBeFocused()
  await expect(said(page)).toHaveText('Saved')

  // What was said does not stay behind on the next page.
  await page.getByRole('link', { name: '← Settings' }).click()
  await expect(said(page)).toHaveText('')
})

test('settings: answering the pause question moves to the heading; typing never moves', async ({ page }) => {
  await seed(page, demoDoc())
  await page.goto('/settings')
  await page.getByLabel('Birth control').selectOption('hormonal')
  await press(button(page, 'Pause'))
  await expect(heading(page)).toBeFocused()
  await expect(said(page)).toHaveText('Saved')

  await pastSecondTap(page)
  await page.getByLabel('Birth control').selectOption('none')
  await press(button(page, 'Not now'))
  await expect(heading(page)).toBeFocused()

  const year = page.getByLabel('Birth year')
  await year.fill('1995')
  await year.press('Enter')
  await expect(year).toBeFocused()
})

test('backup, recovery code and restore keep the place and speak', async ({ page }) => {
  await seed(page, demoDoc())
  await page.goto('/settings/backup')

  await press(button(page, 'Show the code'))
  await expect(page.locator('.code')).toBeVisible()
  await expect(heading(page)).toBeFocused()
  await expect(said(page)).toHaveText('The recovery code is now shown.')
  const code = (await page.locator('.code span').allTextContents()).join('-')

  await press(button(page, 'Back up now'))
  await expect(page.getByText('Backup saved and checked.')).toBeVisible()
  // Still on the button, or on the heading: never lost.
  await expect(page.locator(':focus')).toHaveCount(1)

  await press(button(page, 'Make a new code'))
  await pastSecondTap(page)
  await expect(page.getByText('This makes a new set of backups.')).toBeFocused()
  await press(button(page, 'Cancel'))
  await expect(heading(page)).toBeFocused()

  await press(button(page, 'I have it saved'))
  await expect(heading(page)).toBeFocused()
  await page.getByLabel('Type the code to check you have it').fill(code)
  await press(button(page, 'Check'))
  await expect(heading(page)).toBeFocused()

  // Enter in the field: typing goes on, so focus stays.
  const field = page.getByLabel('Recovery code')
  await field.fill(code)
  await field.press('Enter')
  await expect(said(page)).toContainText('6 periods')
  await expect(field).toBeFocused()

  await press(button(page, 'Find backups'))
  await expect(said(page)).toContainText('6 periods')

  await press(button(page, 'Restore'))
  await expect(page.getByText('Restored.', { exact: true })).toBeVisible()
  await expect(heading(page)).toBeFocused()
  await pastSecondTap(page)
  await press(button(page, 'Undo restore'))
  await expect(page.getByText('Undone.')).toBeVisible()
  await expect(heading(page)).toBeFocused()
})

test('import and undo move to the heading, and the chosen file stays named', async ({ page }) => {
  await seed(page, demoDoc())
  await page.goto('/settings/import')
  const file = page.locator('input[type=file]')
  await file.setInputFiles(csv)
  await expect(button(page, 'Import 1 period')).toBeVisible()
  await expect(page.getByText('periods.csv', { exact: true })).toBeVisible()
  await press(button(page, 'Import 1 period'))
  await expect(page.getByText('Imported: 1 period.')).toBeVisible()
  await expect(heading(page)).toBeFocused()
  await press(button(page, 'Undo'))
  await expect(page.getByText('Import undone.')).toBeVisible()
  await expect(heading(page)).toBeFocused()
})

test('putting an update off moves to the heading', async ({ page, server }) => {
  await seed(page, demoDoc())
  await installed(page)
  await page.goto('/settings/backup')
  await server.upgrade()
  await comeBack(page)
  await expect(ready(page)).toBeVisible()
  await press(button(page, 'Later'))
  await expect(heading(page)).toBeFocused()
})

test('errors are tied to their field', async ({ page }) => {
  await seed(page, demoDoc())
  await button(page, 'Add a past period').click()
  const first = page.getByLabel('First day')
  await expect(first).toHaveAttribute('aria-invalid', 'false')
  await button(page, 'Save').click()
  await expect(first).toHaveAttribute('aria-invalid', 'true')
  await expect(page.getByLabel('Last day')).toHaveAttribute('aria-invalid', 'true')
  await expect(first).toHaveAccessibleDescription('That entry doesn’t look right. Check the dates.')

  // Two digits typed for the year.
  await first.fill('0026-05-04')
  await button(page, 'Save').click()
  await expect(first).toHaveAccessibleDescription('That entry doesn’t look right. Check the dates.')
  // A wrong month: no period lasts that long.
  await first.fill('2026-02-01')
  await page.getByLabel('Last day').fill('2026-11-05')
  await button(page, 'Save').click()
  await expect(first).toHaveAccessibleDescription('That entry doesn’t look right. Check the dates.')
  expect((await stored(page)).periods).toEqual(demoDoc().periods)

  await page.goto('/settings/pause')
  await button(page, 'Add a pause').click()
  const from = page.getByLabel('From')
  await from.fill('')
  await button(page, 'Pause').click()
  await expect(from).toHaveAttribute('aria-invalid', 'true')
  await expect(page.getByLabel('Last paused day')).toHaveAttribute('aria-invalid', 'true')
  await expect(from).toHaveAccessibleDescription('Choose the first day.')

  await page.goto('/settings')
  const year = page.getByLabel('Birth year')
  await year.fill('12')
  await year.blur()
  await expect(year).toHaveAttribute('aria-invalid', 'true')
  await expect(year).toHaveAccessibleDescription(/Enter a year/)

  await page.getByLabel('Birth control').selectOption('hormonal')
  const start = page.getByLabel('First day of the pause')
  await start.fill('')
  await button(page, 'Pause').click()
  await expect(start).toHaveAttribute('aria-invalid', 'true')
  await expect(start).toHaveAccessibleDescription('Choose the first day.')
})

test('the doctor’s table can be reached and is named', async ({ page }) => {
  await seed(page, demoDoc())
  await page.goto('/doctor')
  const table = page.getByRole('region', { name: 'Periods and cycles' })
  await table.focus()
  await expect(table).toBeFocused()
})

test('the screen for unreadable entries has a heading', async ({ page }) => {
  await seed(page, demoDoc())
  await put(page, { doc: { ...demoDoc(), version: 99 } })
  await page.reload()
  await expect(page.getByRole('heading', { level: 1, name: 'Can’t open your entries' })).toBeVisible()
})

// Heights of the marks of a day that is both fertile ahead and a possible period.
test('the dots of a possible period stay clear of the fertile outline', async ({ page }) => {
  const doc = demoDoc()
  await seed(page, doc)
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 844 })
    const gaps = await page.locator('.band.coming ~ .may').evaluateAll((dots) =>
      dots.map((may) => {
        const band = may.parentElement!.querySelector('.band')!.getBoundingClientRect()
        // Above the outline's 2 px bottom line.
        return band.bottom - 2 - may.getBoundingClientRect().bottom
      }),
    )
    expect(gaps.length).toBeGreaterThan(0)
    for (const gap of gaps) expect(gap).toBeGreaterThanOrEqual(2)
  }
})

test('more contrast outlines logged days, and only then', async ({ page }) => {
  await seed(page, demoDoc())
  const band = page.locator('.grid .band.logged').first()
  await expect(band).toHaveCSS('border-top-width', '0px')
  await page.emulateMedia({ contrast: 'more' })
  await expect(band).toHaveCSS('border-top-width', '2px')
})

test('switches stay beside their words and on the screen, also with the largest text', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  const doc = demoDoc()
  doc.settings.language = 'pl'
  doc.settings.showSex = true
  await seed(page, doc)
  for (const size of ['16px', '32px'])
    for (const path of ['/settings', '/doctor', '/log']) {
      await page.goto(path)
      await page.locator('.switch').first().waitFor()
      await page.evaluate((size) => (document.documentElement.style.fontSize = size), size)
      // How far each switch is from the right edge of its row: 0 when beside the words and whole.
      const gaps = await page
        .locator('.switch')
        .evaluateAll((labels) =>
          labels.map((label) => label.getBoundingClientRect().right - label.querySelector('input')!.getBoundingClientRect().right),
        )
      for (const gap of gaps) expect(Math.abs(gap), `${path} at ${size}`).toBeLessThan(1)
    }
})

test('a heading that gets the focus draws no box', async ({ page }) => {
  await seed(page, demoDoc())
  await press(button(page, 'All periods'))
  const title = page.getByRole('heading', { name: 'All periods' })
  await expect(title).toBeFocused()
  await expect(title).toHaveCSS('outline-style', 'none')
})

test('an answer that comes after the page was left moves nothing', async ({ page, server }) => {
  await seed(page, demoDoc())
  await page.goto('/settings/backup')
  await press(button(page, 'Show the code'))
  await expect(page.locator('.code')).toBeVisible()
  const code = (await page.locator('.code span').allTextContents()).join('-')
  await page.getByLabel('Recovery code').fill(code)
  await press(button(page, 'Back up now'))
  await expect(page.getByText('Backup saved and checked.')).toBeVisible()
  let answer = () => {}
  let asked = false
  const held = new Promise<void>((done) => (answer = done))
  server.set((path) => (path.startsWith('/api/') ? ((asked = true), held) : 'pass'))
  await press(button(page, 'Find backups'))
  await expect.poll(() => asked).toBe(true)
  await page.locator('nav a[href="/insights"]').click()
  await expect(heading(page)).toContainText('Your cycle')
  const response = page.waitForResponse(/\/api\/backup/)
  answer()
  await response
  await page.waitForTimeout(300)
  await expect(heading(page)).not.toBeFocused()
})

test('the round button covers nothing, and the dots of today and the selected day stay on top', async ({ page }) => {
  await seed(page, demoDoc())
  const bar = (await page.locator('nav').boundingBox())!
  const round = (await page.locator('nav .log').boundingBox())!
  expect(round.y).toBeGreaterThanOrEqual(bar.y)
  await page.locator('[data-date="2026-12-23"]').click()
  const [dots, circle] = await page
    .locator('[data-date="2026-12-23"]')
    .evaluate((day) => ['.may', '.n'].map((part) => day.querySelector(part)!.getBoundingClientRect().bottom))
  expect(dots).toBeLessThan(circle!)
})

test('a double tap on Remove asks about the pause that was tapped', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 664 })
  const doc = demoDoc()
  doc.pauses = [1, 2, 3, 4, 5, 6, 7].map((n) => ({ from: `2026-0${n}-03`, to: `2026-0${n}-10`, reason: 'none' as const }))
  await seed(page, doc)
  await page.goto('/settings/pause')
  const row = page.locator('.rows > li').nth(4)
  const remove = row.getByRole('button', { name: /^Remove ?:/ })
  // Just above the bottom bar, so that the question under it is out of view.
  await remove.evaluate((b) => scrollTo(0, b.getBoundingClientRect().bottom + scrollY - innerHeight + 80))
  const box = (await remove.boundingBox())!
  const tap = () => page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2)
  await tap()
  await page.waitForTimeout(150)
  await tap()
  await pastSecondTap(page)
  await expect(row.getByText('Remove this pause?')).toBeVisible()
})
