// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

// What could break silently on the calendar: a second tap, Undo, where the focus goes, hidden fertile days.
import type { Locator, Page } from '@playwright/test'
import { demoOpen } from '../src/lib/cycle/fixtures.ts'
import type { Doc } from '../src/lib/cycle/types.ts'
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
  await expect(page.locator('.fertile, .dot, .dots, .ovulation')).toHaveCount(0)
  await expect(page.locator('body')).not.toContainText(/fertil|ovulation|contracep/i)
  const titles = new Set<string>()
  for (let day = 2; day <= 22; day++) {
    await page.locator(`[data-date="2026-12-${String(day).padStart(2, '0')}"]`).click()
    titles.add((await page.locator('.cards > a > span:first-child').allTextContents()).join())
  }
  expect([...titles]).toEqual(['Cycle day'])
})

test('the dots of a possible period can be turned off, on data of the version before the switch', async ({ page }) => {
  const doc = demoDoc()
  const settings: Partial<Doc['settings']> = { ...doc.settings }
  delete settings.showPossible
  await seed(page, { ...doc, version: 1, settings } as unknown as Doc)
  const day = page.locator('[data-date="2026-12-23"]')
  await expect(day).toHaveAccessibleName(/Your period may fall on these days too/)
  await page.goto('/settings')
  const dots = page.getByRole('switch', { name: 'Show days your period may also fall on' })
  await expect(dots).toBeChecked()
  await dots.click()
  await expect.poll(async () => (await stored(page)).settings.showPossible).toBe(false)

  await page.goto('/')
  await button(page, 'What the marks mean').click()
  await expect(page.locator('.legend')).toContainText('Period, expected')
  await expect(page.locator('.legend')).not.toContainText('may fall on')
  await expect(page.locator('.grid .band.expected').first()).toBeVisible()
  await expect(page.locator('.may')).toHaveCount(0)
  await expect(day).not.toHaveAccessibleName(/may fall on/)
})

test('answering the question about a last day stores it', async ({ page }) => {
  await seed(page, demoOpen())
  // Said by the app, in its own language, not by the browser.
  await button(page, 'Save').click()
  await expect(page.getByRole('alert')).toHaveText('That entry doesn’t look right. Check the dates.')
  await page.getByLabel('Choose the last day').fill('2026-12-02')
  await button(page, 'Save').click()
  await expect.poll(async () => (await starts(page)).at(-1)).toEqual({ start: '2026-11-27', end: '2026-12-02' })
  await expect(page.getByLabel('Choose the last day')).toHaveCount(0)
})

test('a pause can be added, changed, ended and removed', async ({ page }) => {
  await seed(page, demoDoc())
  await page.goto('/settings/pause')
  const pauses = async () => (await stored(page)).pauses

  await button(page, 'Add a pause').click()
  await page.getByLabel('From').fill('2026-12-01')
  await button(page, 'Pause').click()
  await expect.poll(pauses).toEqual([{ from: '2026-12-01', reason: 'none' }])

  await pastSecondTap(page)
  await page.getByRole('button', { name: /^Edit ?:/ }).click()
  await page.getByLabel('Reason').selectOption('breastfeeding')
  await page.getByLabel('From').fill('2026-11-30')
  await button(page, 'Save').click()
  await expect.poll(pauses).toEqual([{ from: '2026-11-30', reason: 'breastfeeding' }])

  await pastSecondTap(page)
  await button(page, 'End the pause').click()
  await expect.poll(pauses).toEqual([{ from: '2026-11-30', to: '2026-12-09', reason: 'breastfeeding' }])

  await pastSecondTap(page)
  await page.getByRole('button', { name: /^Remove ?:/ }).click()
  await pastSecondTap(page)
  await button(page, 'Remove').click()
  await expect.poll(pauses).toEqual([])
})

test('the page title says nothing about the day being viewed', async ({ page }) => {
  await seed(page, demoDoc())
  await page.locator('[data-date="2026-12-01"]').click()
  await page.locator('.cards > a').first().click()
  await expect(page.getByRole('heading', { level: 1 })).toContainText('1 Dec')
  await expect(page).toHaveTitle('Day · Ovary Action')
})

test('the expected range starts today once its first day has passed', async ({ page }) => {
  await seed(page, demoDoc())
  await expect(page.locator('#circle')).toContainText(/Expected 23\s*–\s*27 Dec/)
  await page.clock.setFixedTime(new Date('2026-12-24T09:41:00'))
  await page.reload()
  await expect(page.locator('#circle')).toContainText(/Expected 24\s*–\s*27 Dec/)
})

test('the estimated day of ovulation is marked, named and explained', async ({ page }) => {
  await seed(page, demoDoc())
  const day = page.locator('[data-date="2026-12-10"]')
  await expect(day.locator('.ovulation')).toBeVisible()
  await expect(day).toHaveAccessibleName(/Ovulation, estimated/)
  await day.click()
  await page.locator('.cards > a').first().click()
  await expect(page.locator('.chance')).toContainText('It can fall anywhere from 7 December to 17 December. Estimated from dates only. Not contraception.')
})

test('a double tap on Remove only asks', async ({ page }) => {
  await seed(page, demoDoc())
  const before = await starts(page)
  await button(page, 'All periods').click()
  await page.getByRole('button', { name: /^Edit ?:/ }).first().click()
  await doubleTap(page, button(page, 'Remove'))
  await expect(page.getByText('Remove this period?')).toBeVisible()
  await pastSecondTap(page)
  expect(await starts(page)).toEqual(before)
  await button(page, 'Remove').click()
  await expect(page.locator('dialog').getByRole('listitem')).toHaveCount(before.length - 1)
})

test('a pause keeps its reason under the circle, also with hormonal birth control', async ({ page }) => {
  const doc = demoDoc()
  doc.settings.birthControl = 'hormonal'
  doc.pauses = [{ from: '2026-12-05', reason: 'pregnancy' }]
  await seed(page, doc)
  await expect(page.locator('.notes').getByText('Pregnancy', { exact: true })).toBeVisible()
})
