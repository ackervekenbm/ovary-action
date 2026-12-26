// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

// What could break silently on the calendar: a second tap, Undo, where the focus goes, hidden fertile days.
import type { Locator, Page } from '@playwright/test'
import { demoDoc } from '../src/lib/data/demo.ts'
import { button, expect, pastSecondTap, seed, stored, TODAY, test } from './fixtures.ts'

const starts = async (page: Page) => (await stored(page)).periods

async function doubleTap(page: Page, target: Locator) {
  const box = (await target.boundingBox())!
  const tap = () => page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2)
  await tap()
  // A person's two taps, not two in the same instant.
  await page.waitForTimeout(80)
  await tap()
}

test('a double tap starts one period, and Undo takes it back once', async ({ page }) => {
  await seed(page, demoDoc())
  const before = await starts(page)
  await doubleTap(page, button(page, 'Log period'))
  await pastSecondTap(page)
  expect(await starts(page)).toEqual([...before, { start: TODAY }])

  await doubleTap(page, button(page, 'Undo'))
  await pastSecondTap(page)
  expect(await starts(page)).toEqual(before)
  await expect(page.getByRole('alert')).toHaveCount(0)
  await expect(page.locator('dialog[open]')).toHaveCount(0)
})

test('with a keyboard, the focus never falls to the page', async ({ page }) => {
  await seed(page, demoDoc())
  const press = async (target: Locator) => {
    await target.focus()
    await page.keyboard.press('Enter')
    await pastSecondTap(page)
  }
  await press(button(page, 'Log period'))
  await press(button(page, 'Undo'))
  await expect(page.locator('#circle')).toBeFocused()

  await press(button(page, 'All periods'))
  await press(page.getByRole('button', { name: /Edit.*Jul/ }))
  await expect(page.getByRole('heading', { name: 'Edit period' })).toBeFocused()
  await press(button(page, 'Remove'))
  await press(page.locator('dialog').getByRole('button', { name: 'Remove', exact: true }))
  // Back on the list, at its title.
  await expect(page.getByRole('heading', { name: 'All periods' })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect.poll(async () => (await starts(page)).some((p) => p.start.startsWith('2026-07'))).toBe(false)
})

test('with fertile days off, no day looks or reads differently', async ({ page }) => {
  const doc = demoDoc()
  doc.settings.showFertile = false
  await seed(page, doc)
  await expect(page.locator('.fertile, .dot, .dots')).toHaveCount(0)
  await expect(page.locator('body')).not.toContainText(/fertil|ovulation|contracep/i)
  const titles = new Set<string>()
  for (let day = 2; day <= 22; day++) {
    await page.locator(`[data-date="2026-12-${String(day).padStart(2, '0')}"]`).click()
    titles.add((await page.locator('.cards > a > span:first-child').allTextContents()).join())
  }
  expect([...titles]).toEqual(['Cycle day'])
})
