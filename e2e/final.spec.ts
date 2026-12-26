// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

// What must be said, and what must not show over her shoulder.
import type { Page } from '@playwright/test'
import { addDays } from '../src/lib/cycle/dates.ts'
import { docOf, fromLengths, period } from '../src/lib/cycle/fixtures.ts'
import { demoDoc } from '../src/lib/data/demo.ts'
import { button, expect, link, pastSecondTap, put, seed, stored, TODAY, test } from './fixtures.ts'

const main = (page: Page) => page.locator('main')
const nav = (page: Page, name: string) => page.getByRole('navigation').getByRole('link', { name }).click()
const unusual = 'Cycles shorter than 21 or longer than 35 days are worth mentioning to your doctor.'
const prolonged = 'Some periods lasted more than 7 days. Mention this to your doctor.'

test('a period still running after 7 days points to a doctor', async ({ page }) => {
  const doc = demoDoc()
  doc.periods.push({ start: addDays(TODAY, -11) })
  doc.periods.splice(5, 1)
  for (let i = 0; i < 12; i++) doc.days[addDays(TODAY, -i)] = { flow: 'heavy' }
  await seed(page, doc)
  await expect(main(page)).toContainText(prolonged)
  await nav(page, 'Insights')
  await expect(main(page)).toContainText(prolonged)
  await nav(page, 'Doctor')
  await expect(main(page)).toContainText('at least 12 days')
})

test('a cycle late beyond 35 days points to a doctor, beside the pregnancy test', async ({ page }) => {
  const doc = docOf(fromLengths([28, 28, 28], '2026-06-15'), { days: { '2026-09-20': { unprotectedSex: true } } })
  doc.settings.showSex = true
  await seed(page, doc)
  await expect(main(page)).toContainText("The app can't tell why.")
  await expect(main(page)).toContainText('21 days after the last unprotected sex.')
  await expect(main(page)).toContainText(unusual)
  await nav(page, 'Insights')
  await expect(main(page)).toContainText(unusual)
})

const nothing = /emergency|unprotected sex/i

test('with unprotected sex hidden, no screen names it or the pill', async ({ page }) => {
  const doc = demoDoc()
  doc.days['2026-11-29'] = { flow: 'medium', unprotectedSex: true, emergencyPill: true }
  await seed(page, doc)
  await expect(main(page)).not.toContainText(nothing)
  // Today's details, not the day it was logged on.
  await page.locator('.cards a').first().click()
  await expect(main(page)).toContainText("Can't estimate".toLowerCase())
  await expect(main(page)).not.toContainText(nothing)
  await page.goto('/insights')
  await expect(main(page)).not.toContainText(nothing)
  await page.goto('/doctor')
  await expect(page.locator('article')).not.toContainText(nothing)
  // She can put both in the summary.
  await page.getByRole('switch', { name: 'Include unprotected sex' }).check()
  await expect(page.locator('article')).toContainText('Emergency pill: 29')
})

test('with unprotected sex hidden, a late period mentions a test without it', async ({ page }) => {
  const doc = docOf(fromLengths([28, 28, 28], '2026-08-01'), { days: { '2026-10-30': { unprotectedSex: true } } })
  await seed(page, doc)
  await expect(main(page)).toContainText('Most pregnancy tests work from the first day of a missed period.')
  await expect(main(page)).not.toContainText(nothing)
})

test('the button that ends a period says which day it stores', async ({ page }) => {
  await seed(page, docOf([period('2026-10-28'), { start: '2026-12-08' }]))
  await button(page, 'Last day is today').click()
  await pastSecondTap(page)
  expect((await stored(page)).periods.at(-1)).toEqual({ start: '2026-12-08', end: TODAY })
})

test('hormonal birth control without a pause shows no fertile estimate, and says why', async ({ page }) => {
  await seed(page, demoDoc())
  await expect(main(page)).toContainText('Oestrogen peaks')
  await nav(page, 'Settings')
  await page.getByLabel('Birth control').selectOption('hormonal')
  await button(page, 'Not now').click()
  await nav(page, 'Calendar')
  const why = 'Hormonal birth control can change ovulation, so this can’t be estimated.'
  await expect(main(page)).toContainText(why)
  await expect(main(page)).not.toContainText('Oestrogen peaks')
  await expect(page.locator('.cards')).toContainText("Can't estimate")
  await page.locator('.cards a').first().click()
  await expect(main(page)).toContainText(why)
  await expect(main(page)).toContainText('Typical patterns aren’t shown with hormonal birth control.')
})

test('a refused first backup is said, lets her go on, and stays on the calendar', async ({ page, server }) => {
  await page.goto('/')
  await button(page, 'English').click()
  await button(page, 'Start new').click()
  await button(page, 'Skip').click()
  await page.locator('.code').waitFor()
  const code = await stored<string>(page, 'backupCode', 'meta')
  await page.getByLabel('Type the code to check you have it').fill(code)
  await button(page, 'Check').click()
  // Whatever it answers, it is not a backup.
  server.set((path) => (path.startsWith('/api/backup') ? 'login' : 'pass'))
  await button(page, 'Open the calendar').click()
  const failed = 'The backup failed. Your entries are still on this phone.'
  await expect(page.getByText(failed)).toBeVisible()
  await button(page, 'Open the calendar').click()
  await page.locator('.grid').waitFor()
  await expect(main(page)).toContainText(failed)
  await expect(link(page, 'Open backup')).toBeVisible()
})

test('entries that can’t be read can be restored over, and are kept until then', async ({ page }) => {
  await seed(page, demoDoc())
  await page.goto('/settings/backup')
  await button(page, 'Show the code').click()
  await page.locator('.code').waitFor()
  await button(page, 'Back up now').click()
  await expect(page.getByText('Backup saved and checked.')).toBeVisible()
  const code = await stored<string>(page, 'backupCode', 'meta')
  const damaged = { version: 1, broken: true }
  await put(page, { doc: damaged })
  await page.goto('/')
  await expect(page.getByRole('alert')).toContainText("Your entries can't be opened right now.")
  await page.getByLabel('Recovery code').fill(code)
  await button(page, 'Find backups').click()
  await button(page, 'Restore').waitFor()
  expect(await stored(page)).toEqual(damaged)
  await button(page, 'Restore').click()
  await page.locator('.grid').waitFor()
  expect((await stored(page)).periods).toHaveLength(6)
  expect(await stored(page, 'previous')).toEqual(damaged)
})
