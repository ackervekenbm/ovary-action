// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

// Every screen at 390 px in both languages. The fixtures fail it on a request to another origin or any
// complaint about the content policy.
import type { Page } from '@playwright/test'
import { docOf, fromLengths } from '../src/lib/cycle/fixtures.ts'
import { demoDoc } from '../src/lib/data/demo.ts'
import { en } from '../src/lib/i18n/en.ts'
import { pl } from '../src/lib/i18n/pl.ts'
import { expect, seed, test } from './fixtures.ts'

const fits = async (page: Page, what: string) => {
  await page.evaluate(() => document.fonts.ready)
  expect(await page.evaluate(() => document.documentElement.scrollWidth), what).toBeLessThanOrEqual(390)
}

for (const [language, m] of [['en', en], ['pl', pl]] as const)
  test(`the whole tour in ${language}, with nothing wider than the screen`, async ({ page }) => {
    const doc = demoDoc()
    doc.settings.language = language
    await seed(page, doc)
    await expect(page.locator('html')).toHaveAttribute('lang', language)
    await fits(page, 'calendar')
    await page.getByRole('button', { name: m.periodEditor.all }).click()
    await fits(page, 'periods')
    await page.keyboard.press('Escape')
    await page.locator('.cards a').first().click()
    await page.waitForURL('**/day')
    await fits(page, 'day')
    await page.locator('a[href$="/log"]').click()
    await expect(page.getByRole('group', { name: m.log.moodTitle })).toBeVisible()
    await fits(page, 'log')
    await page.locator('header a').click()
    await page.waitForURL('**/day')
    await page.goto('/')

    const nav = page.getByRole('navigation')
    for (const [name, title] of [
      [m.nav.insights, m.nav.insights],
      [m.nav.doctor, m.doctor.title],
      [m.nav.settings, m.settings.title],
      [m.nav.calendar, m.nav.calendar],
    ] as const) {
      await nav.getByRole('link', { name, exact: true }).click()
      await expect(page).toHaveTitle(new RegExp(title))
      await expect(page.locator('main h1')).toBeAttached()
      await fits(page, name)
    }
    for (const [route, title] of [
      ['backup', m.backup.title],
      ['delete', m.delete.title],
      ['export', m.export.title],
      ['import', m.import.title],
      ['pause', m.settings.pause],
    ] as const) {
      await page.goto(`/settings/${route}`)
      await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible()
      await fits(page, route)
    }
    await page.goto('/about')
    await expect(page.getByRole('heading', { level: 1, name: m.about.title })).toBeVisible()
    await expect(page.getByRole('link', { name: m.about.report })).toHaveAttribute(
      'href',
      /\/issues\/new\?template=bug\.yml&version=\w+$/,
    )
    await fits(page, 'about')
  })

test('the doctor page counts what it says it counts', async ({ page }) => {
  await seed(page, docOf(fromLengths([28, 38, 28, 28, 28, 28, 28, 28, 28, 28], '2026-01-05')))
  await page.goto('/doctor')
  const main = page.locator('main')
  await expect(main).toContainText(
    'Regularity: regular so far; shortest and longest differ by 0 days, limit 7 days (cycles counted: 4, left out: 0)',
  )
  await page.getByRole('radio', { name: '1 year' }).check()
  await expect(main).toContainText('no label, as regularity is judged over 6 months; shortest and longest differ by 10 days')
  await page.getByRole('switch', { name: 'Include notes' }).check()
  // Notes are off again on every opening.
  await page.getByRole('navigation').getByRole('link', { name: 'Insights' }).click()
  await page.getByRole('navigation').getByRole('link', { name: 'Doctor' }).click()
  await expect(page.getByRole('switch', { name: 'Include notes' })).not.toBeChecked()
})
