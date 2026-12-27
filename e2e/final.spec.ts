// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

// What must be said, and what must not show to someone looking on.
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
  // Past day 35 the two lines are the test and the doctor.
  await expect(page.locator('.notes p')).toHaveCount(2)
  await expect(main(page)).toContainText('21 days after the last unprotected sex.')
  await expect(main(page)).toContainText(unusual)
  await nav(page, 'Insights')
  await expect(main(page)).toContainText(unusual)
})

const bleedingInPregnancy =
  'If you are pregnant, contact your doctor or midwife straight away about any bleeding, even light.'
const heavy = 'Get medical help the same day if you soak through a pad or tampon every hour for several hours.'

test('a pregnancy pause says what to do about bleeding, without opening anything', async ({ page }) => {
  const doc = demoDoc()
  doc.pauses = [{ from: '2026-12-01', reason: 'pregnancy' }]
  await seed(page, doc)
  await expect(page.locator('.notes p')).toHaveText([bleedingInPregnancy, 'Pregnancy'])
})

test('bleeding after sex is pointed to a doctor where it is logged', async ({ page }) => {
  await seed(page, demoDoc())
  await page.goto('/log')
  const advice = page.getByText('Bleeding after sex is always worth having checked by a doctor.')
  await expect(advice).toBeHidden()
  await page.getByRole('checkbox', { name: 'Bleeding after sex' }).check()
  await expect(advice).toBeVisible()
})

test('the summary names notes, mood and energy as left out', async ({ page }) => {
  await seed(page, demoDoc())
  await page.goto('/doctor')
  const paper = page.locator('article')
  await expect(paper).toContainText('Notes: not included')
  await expect(paper).toContainText('Mood and energy by day: not included')
  await page.getByRole('switch', { name: 'Include notes' }).check()
  await expect(paper).not.toContainText('Notes: not included')
  await expect(paper).toContainText('Mood and energy by day: not included')
})

for (const [how, from] of [
  ['a picked day', '2026-07-01'],
  ['the first logged period', '2026-07-06'],
]) {
  test(`stopping hormonal birth control asks when it began: ${how}`, async ({ page }) => {
    const doc = demoDoc()
    doc.settings.birthControl = 'hormonal'
    await seed(page, doc)
    await nav(page, 'Settings')
    await page.getByLabel('Birth control').selectOption('none')
    const field = page.getByLabel('First day of the pause')
    // Nothing is made up for the user.
    await expect(field).toHaveValue('')
    if (how === 'a picked day') {
      await field.fill(from!)
      await button(page, 'Save').click()
    } else await button(page, 'I don’t know: from my first logged period, 6 July 2026').click()
    await expect(field).toBeHidden()
    await expect(page.getByLabel('Birth control')).toHaveValue('none')
    expect((await stored(page)).settings.birthControl).toBe('none')
    expect((await stored(page)).pauses).toEqual([{ from, to: addDays(TODAY, -1), reason: 'hormonal' }])
  })
}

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
})

test('the summary says that sex and the pill are left out, whatever is logged', async ({ page, browserName }) => {
  const without = demoDoc()
  delete without.days['2026-11-10']
  const logged = demoDoc()
  logged.days['2026-11-29'] = { flow: 'medium', unprotectedSex: true, emergencyPill: true }
  const line = page.locator('article p', { hasText: 'emergency pill' })
  const left = 'Unprotected sex and emergency pill: not included'
  await seed(page, without)
  for (const doc of [without, logged]) {
    doc.settings.showSex = doc === logged
    await put(page, { doc })
    await page.goto('/doctor')
    await expect(line).toHaveText([left])
  }
  // One A4 page, as it would be saved, also with the phone's largest text. Only Chromium can print here.
  if (browserName === 'chromium') {
    await page.evaluate(() => (document.documentElement.style.fontSize = '32px'))
    const pdf = await page.pdf({ format: 'A4', margin: { top: '1cm', bottom: '1cm', left: '1cm', right: '1cm' } })
    expect(pdf.toString('latin1').match(/\/Type\s*\/Page\b/g)).toHaveLength(1)
    await page.evaluate(() => (document.documentElement.style.fontSize = ''))
  }
  // Both can be put in.
  await page.getByRole('switch', { name: 'Include unprotected sex and the emergency pill' }).check()
  await expect(page.locator('article')).toContainText('Emergency pill: 29')
  await expect(page.locator('article')).not.toContainText(left)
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
  await expect(main(page)).toContainText('Rising to a peak')
  await nav(page, 'Settings')
  await page.getByLabel('Birth control').selectOption('hormonal')
  await button(page, 'Not now').click()
  await nav(page, 'Calendar')
  const why = 'Hormonal birth control can change ovulation, so this can’t be estimated.'
  await expect(main(page)).toContainText(why)
  await expect(main(page)).not.toContainText('Rising to a peak')
  await expect(page.locator('.cards')).toContainText("Can't estimate")
  await page.locator('.cards a').first().click()
  await expect(main(page)).toContainText(why)
  await expect(main(page)).toContainText('Typical patterns aren’t shown with hormonal birth control.')
})

for (const how of ['Not now', 'leaving Settings']) {
  test(`birth control stays hormonal until there is an answer: ${how}`, async ({ page }) => {
    const doc = demoDoc()
    doc.settings.birthControl = 'hormonal'
    await seed(page, doc)
    await nav(page, 'Settings')
    const select = page.getByLabel('Birth control')
    await select.selectOption('none')
    await expect(page.getByLabel('First day of the pause')).toBeVisible()
    await expect(select).toHaveValue('hormonal')
    if (how === 'Not now') await button(page, 'Not now').click()
    else await nav(page, 'Calendar').then(() => nav(page, 'Settings'))
    await expect(select).toHaveValue('hormonal')
    expect((await stored(page)).settings.birthControl).toBe('hormonal')
  })
}

const lateTest = 'Most pregnancy tests work from the first day of a missed period.'
const cantTell = "The app can't tell why."

test('a late period keeps the test line beside a doubtful start', async ({ page }) => {
  const doc = docOf(fromLengths([28, 28, 28], '2026-08-01'))
  doc.periods.push(period('2026-10-30', 3))
  await seed(page, doc)
  await expect(page.locator('.notes p')).toHaveText(['Please check when your last period started.', lateTest])
})

test('with hormonal birth control, day 35 brings the test line but no doctor line', async ({ page }) => {
  const doc = docOf(fromLengths([28, 28, 28], '2026-06-15'))
  doc.settings.birthControl = 'hormonal'
  await seed(page, doc)
  await expect(page.locator('.notes p')).toHaveText([lateTest, cantTell])
  await nav(page, 'Insights')
  await expect(main(page)).not.toContainText(unusual)
})

test('after a miscarriage, long bleeding brings only the heavy-bleeding sentence, on both screens', async ({ page }) => {
  const doc = demoDoc()
  doc.pauses = [{ from: '2026-12-05', reason: 'miscarriage' }]
  doc.periods.push({ start: addDays(TODAY, -11) })
  doc.periods.splice(5, 1)
  for (let i = 0; i < 12; i++) doc.days[addDays(TODAY, -i)] = { flow: 'heavy' }
  await seed(page, doc)
  await expect(page.locator('.notes p')).toHaveText([heavy, 'After a miscarriage'])
  await nav(page, 'Insights')
  await expect(main(page)).toContainText(heavy)
  await expect(main(page)).not.toContainText(prolonged)
})

test('a refused first backup is said, lets the start go on, and stays on the calendar', async ({ page, server }) => {
  await page.goto('/')
  await button(page, 'English').click()
  await button(page, 'Start new').click()
  await button(page, 'Next').click()
  await button(page, 'Skip').click()
  await page.locator('.code').waitFor()
  const code = await stored<string>(page, 'backupCode', 'meta')
  await button(page, 'I have it saved').click()
  await page.getByLabel('Type the code to check you have it').fill(code)
  await button(page, 'Check').click()
  // Whatever it answers, it is not a backup.
  server.set((path) => (path.startsWith('/api/backup') ? 'login' : 'pass'))
  await button(page, 'Open the calendar').click()
  const failed = 'The backup failed. Your entries are still on this phone.'
  await expect(page.getByText(failed)).toBeVisible()
  // Still on the button, or on the heading: never lost.
  await expect(page.locator(':focus')).toHaveCount(1)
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

test('a passing storage fault never ends in a restore over healthy entries', async ({ page }) => {
  await seed(page, demoDoc())
  await page.goto('/settings/backup')
  await button(page, 'Show the code').click()
  await page.locator('.code').waitFor()
  await button(page, 'Back up now').click()
  await expect(page.getByText('Backup saved and checked.')).toBeVisible()
  const code = await stored<string>(page, 'backupCode', 'meta')
  const newer = demoDoc()
  newer.periods.push({ start: '2026-12-09' })
  await put(page, { doc: newer })
  // Every page starts with storage that fails, until the test mends it.
  await page.addInitScript(() => {
    const real = IDBDatabase.prototype.transaction
    const w = window as { mended?: boolean }
    IDBDatabase.prototype.transaction = function (...args) {
      if (!w.mended) throw new DOMException('made up', 'UnknownError')
      return real.apply(this, args)
    }
  })
  const mend = () => page.evaluate(() => void ((window as { mended?: boolean }).mended = true))
  const untouched = async () => {
    await page.locator('.grid, main h1').first().waitFor()
    await expect(page.getByRole('alert')).toHaveCount(0)
    expect(await stored(page)).toEqual(newer)
    expect(await stored(page, 'previous')).toBeUndefined()
  }

  // Mended between the preview and the tap on Restore.
  await page.goto('/')
  await page.getByLabel('Recovery code').fill(code)
  await button(page, 'Find backups').click()
  await button(page, 'Restore').waitFor()
  await mend()
  await button(page, 'Restore').click()
  await untouched()

  // Mended before anyone looks for a backup.
  await page.goto('/')
  await page.getByLabel('Recovery code').fill(code)
  await mend()
  await button(page, 'Find backups').click()
  await untouched()

  // And before a file is picked.
  await page.goto('/')
  await page.getByLabel('Recovery code').fill(code)
  await mend()
  await page.locator('input[type=file]').setInputFiles({ name: 'b.ovary-backup', mimeType: 'application/json', buffer: Buffer.from('x') })
  await untouched()
})
