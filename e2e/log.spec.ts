// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

// Nothing entered is lost: leaving, a second Done, a refused write, a second tab.
import type { Page } from '@playwright/test'
import { demoDoc } from '../src/lib/data/demo.ts'
import { button, expect, link, pastSecondTap, seed, stored, TODAY, test } from './fixtures.ts'

const blank = () => ({ ...demoDoc(), days: {} })
const note = (page: Page) => page.getByRole('textbox', { name: 'Notes' })
const today = async (page: Page) => (await stored(page)).days[TODAY]
const path = (page: Page) => new URL(page.url()).pathname
// From the calendar through the app's own link, so that "back" has somewhere to go.
async function openLog(page: Page) {
  await page.locator('a[href$="/log"]').first().click()
  await note(page).waitFor()
}

const leaves: [string, (page: Page) => Promise<unknown>][] = [
  ['Done', (page) => link(page, 'Done').click()],
  ['the back gesture', (page) => page.goBack()],
  ['the app going away', (page) => page.evaluate(() => dispatchEvent(new Event('pagehide')))],
]
for (const [how, leave] of leaves)
  test(`a note just typed survives ${how}`, async ({ page }) => {
    await seed(page, blank())
    await openLog(page)
    await note(page).pressSequentially('kept')
    await leave(page)
    await expect.poll(async () => (await today(page))?.note).toBe('kept')
  })

test('a double tap on Done goes back one step and does not reopen the log', async ({ page }) => {
  await seed(page, blank())
  await page.locator('.cards a').first().click()
  await link(page, 'Edit day').click()
  await note(page).pressSequentially('n')
  // Both on Done itself, as when the save is slow.
  await link(page, 'Done').evaluate((done: HTMLElement) => {
    done.click()
    done.click()
  })
  await page.waitForURL('**/day')
  // The second tap when the save is quick: it lands on "Edit day", which has taken Done's place.
  await link(page, 'Edit day').click()
  // A second step either way would arrive within this.
  await page.waitForTimeout(700)
  expect(path(page)).toBe('/day')
  await expect.poll(async () => (await today(page))?.note).toBe('n')
  await link(page, 'Edit day').click()
  await page.waitForURL('**/log')
})

test('a refused write is shown, keeps what was typed, and asks before leaving', async ({ page }) => {
  await seed(page, blank())
  await openLog(page)
  await page.evaluate(() => {
    const put = IDBObjectStore.prototype.put
    Object.assign(window, { allow: () => (IDBObjectStore.prototype.put = put) })
    IDBObjectStore.prototype.put = () => {
      throw new DOMException('full', 'QuotaExceededError')
    }
  })
  await note(page).pressSequentially('keep me')
  await expect(page.getByRole('alert')).toContainText(/Not saved.*full/s)
  await link(page, 'Done').click()
  await expect(page.getByRole('dialog', { name: 'This is not saved. Leave anyway and lose it?' })).toBeVisible()
  await button(page, 'Stay here').click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  expect(path(page)).toBe('/log')
  await expect(note(page)).toHaveValue('keep me')

  await page.evaluate(() => (window as unknown as { allow: () => void }).allow())
  await link(page, 'Done').click()
  await expect.poll(async () => (await today(page))?.note).toBe('keep me')
  await expect.poll(() => path(page)).toBe('/')
})

test('what cannot be stored is left behind only when asked', async ({ page }) => {
  await seed(page, blank())
  await openLog(page)
  await page.evaluate(() => {
    IDBObjectStore.prototype.put = () => {
      throw new DOMException('full', 'QuotaExceededError')
    }
  })
  await note(page).pressSequentially('lose me')
  await expect(page.getByRole('alert')).toContainText(/Not saved.*full/s)
  // Closing the question is staying.
  await link(page, 'Done').click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  expect(path(page)).toBe('/log')
  await link(page, 'Done').click()
  await button(page, 'Leave without saving').click()
  await expect.poll(() => path(page)).toBe('/')
  expect((await today(page))?.note).toBeUndefined()
})

test('an edit in two tabs keeps both', async ({ page, context }) => {
  await seed(page, blank())
  const other = await context.newPage()
  await other.goto('/log')
  await note(other).pressSequentially('from the other tab')
  await expect.poll(async () => (await today(page))?.note).toBe('from the other tab')

  await button(page, 'Log period').click()
  await expect.poll(async () => (await stored(page)).periods.at(-1)).toEqual({ start: TODAY })
  await other.getByRole('checkbox', { name: 'Calm' }).click()
  await expect.poll(() => today(page)).toEqual({ note: 'from the other tab', moods: ['calm'] })
  expect((await stored(page)).periods.at(-1)).toEqual({ start: TODAY })
  // And each tab shows the other's entry.
  await expect(other.getByText('Day 1 of your period')).toBeVisible()
})

test('the + opens today when the selected day has not happened yet', async ({ page }) => {
  await seed(page, demoDoc())
  await page.locator('[data-date="2026-12-20"]').click()
  await link(page, 'Insights').click()
  await link(page, 'Log a day').click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/^Today/)
})

test('an entry dated after today is removed only after an answer, and the focus stays on the page', async ({ page }) => {
  const doc = demoDoc()
  doc.days['2026-12-20'] = { energy: 3 }
  await seed(page, doc)
  await button(page, 'Open that day').click()
  const heading = page.getByRole('heading', { level: 1 })
  await button(page, 'Remove this entry').dblclick()
  await expect(page.getByText('Remove this entry?')).toBeVisible()
  await pastSecondTap(page)
  expect((await stored(page)).days['2026-12-20']).toEqual({ energy: 3 })
  await button(page, 'Cancel').press('Enter')
  await expect(heading).toBeFocused()
  await button(page, 'Remove this entry').press('Enter')
  await pastSecondTap(page)
  await button(page, 'Remove').press('Enter')
  await expect(page.getByText('Entry removed.')).toBeVisible()
  await expect(heading).toBeFocused()
  await button(page, 'Undo').press('Enter')
  await expect(heading).toBeFocused()
  expect((await stored(page)).days['2026-12-20']).toEqual({ energy: 3 })
})
