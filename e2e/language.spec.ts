// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

// The app in one language on a phone in another, after changing one's mind. Text alone does not show what the browser
// draws itself, so i18n.test.ts keeps those controls out.
import type { Page } from '@playwright/test'
import { demoDoc } from '../src/lib/data/demo.ts'
import { button, expect, seed, test } from './fixtures.ts'

test.use({ locale: 'pl-PL' })

// Polish letters anywhere on screen or in a label, apart from what is marked as Polish.
const polish = (page: Page) =>
  page.evaluate(() => {
    const body = document.body.cloneNode(true) as HTMLElement
    for (const e of body.querySelectorAll('[lang=pl], script, style')) e.remove()
    const labels = [...body.querySelectorAll('*')].flatMap((e) =>
      ['aria-label', 'placeholder', 'title', 'alt', 'data-shown'].map((a) => e.getAttribute(a) ?? ''),
    )
    return [document.title, body.textContent, ...labels].join('\n').match(/.{0,20}[ąćęłńóśźż].{0,20}/gi) ?? []
  })

test('Polish first, then back and English: first start is English to the end', async ({ page }) => {
  await page.goto('/')
  await button(page, 'Polski').click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Jak chcesz zacząć?')
  expect(await polish(page)).not.toEqual([])
  await button(page, 'Wstecz').click()
  await button(page, 'English').click()
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  await button(page, 'Restore with a recovery code').click()
  expect(await polish(page)).toEqual([])
  await button(page, 'Back').click()
  await button(page, 'Start new').click()
  expect(await polish(page)).toEqual([])
  await button(page, 'Next').click()
  await button(page, 'Import from a file').click()
  const names = page.getByText('More about the file')
  await expect(names).toBeVisible()
  // The column names it accepts are listed in both languages on purpose.
  await page.locator('details').evaluate((e) => e.remove())
  expect(await polish(page)).toEqual([])
  await button(page, 'Back').click()
  await button(page, 'Skip').click()
  await page.locator('.code').waitFor()
  expect(await polish(page)).toEqual([])
})

test('a change in the settings reaches every screen', async ({ page }) => {
  const doc = demoDoc()
  doc.settings.language = 'pl'
  await seed(page, doc)
  await page.goto('/settings')
  await page.getByLabel('Język').selectOption('en')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Settings')
  for (const path of ['/', '/day', '/log', '/insights', '/doctor', '/settings', '/about', '/missing', ...['pause', 'backup', 'export', 'delete'].map((p) => `/settings/${p}`)]) {
    await page.goto(path)
    await page.getByRole('heading').first().waitFor({ state: 'attached' })
    expect(await polish(page), path).toEqual([])
  }
})

test('the home screen steps name the menus as the phone does', async ({ page, browserName }) => {
  test.skip(browserName !== 'webkit', 'only an iPhone is asked to do this')
  await page.addInitScript(() => Object.defineProperty(navigator, 'standalone', { value: false }))
  await page.goto('/')
  await button(page, 'English').click()
  await expect(page.getByText('Tap “Udostępnij”')).toBeVisible()
  await expect(page.getByText('Choose “Do ekranu początkowego”')).toBeVisible()
})
