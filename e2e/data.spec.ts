// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

// First start, backup and restore, delete, import, and two phones on one code.
import { readFile } from 'node:fs/promises'
import type { Page } from '@playwright/test'
import { demoDoc } from '../src/lib/data/demo.ts'
import { button, expect, expectNoEntriesCached, installed, link, pastSecondTap, put, seed, stored, test } from './fixtures.ts'

const meta = <T = string>(page: Page, key: string) => stored<T>(page, key, 'meta')
const csv = (text: string) => ({ name: 'periods.csv', mimeType: 'text/csv', buffer: Buffer.from(text) })
// What the calendar's circle says, reached without loading a page, so it shows what this tab holds.
async function circle(page: Page) {
  await page.locator('nav a[href="/"]').click()
  await page.locator('.grid').waitFor()
  return page.locator('#circle').innerText()
}
// Through the app's own links, which work with or without the server.
async function settings(page: Page, row: string) {
  await page.locator('nav a[href$="/settings"]').click()
  await page.locator('a.row', { hasText: row }).first().click()
}
async function backUp(page: Page) {
  await settings(page, 'Backup')
  await button(page, 'Show the code').click()
  await page.locator('.code').waitFor()
  await button(page, 'Back up now').click()
  await expect(page.getByText('Backup saved and checked.')).toBeVisible()
  return meta(page, 'backupCode')
}
async function deleteEverything(page: Page) {
  await settings(page, 'Delete everything')
  await page.getByLabel('Type DELETE to confirm').fill('delete')
  await button(page, 'Delete everything').click()
  await expect(page.getByText('Everything is deleted.')).toBeVisible()
  expect(await stored(page)).toBeUndefined()
  expect(await stored(page, 'beforeUpdate')).toBeUndefined()
  expect(await meta(page, 'backupCode')).toBeUndefined()
}

test('first start to the end, then wipe and restore with the code', async ({ page, server }) => {
  await page.goto('/')
  await button(page, 'English').click()
  await button(page, 'Start new').click()
  await button(page, 'Next').click()
  await button(page, 'Add a past period').click()
  await page.getByLabel('First day').fill('2026-11-27')
  await page.getByLabel('Last day').fill('2026-12-01')
  await button(page, 'Save').click()
  await expect(page.locator('dialog[open]')).toHaveCount(0)
  // The button that opened it has gone.
  await expect(page.getByRole('heading', { name: 'Your past periods' })).toBeFocused()
  // Halfway: a reload lands on the same step.
  await page.reload()
  await page.getByRole('heading', { name: 'Your past periods' }).waitFor()
  await button(page, 'Next').click()
  await page.locator('.code').waitFor()
  const code = await meta(page, 'backupCode')
  await expect(button(page, 'Open the calendar')).toHaveCount(0)
  await button(page, 'I have it saved').click()
  // It is typed from where it was kept, not from the screen.
  await expect(page.locator('.code')).toHaveCount(0)
  await page.getByLabel('Type the code to check you have it').fill(code.toLowerCase().replaceAll('-', ' '))
  await button(page, 'Check').click()
  await button(page, 'Open the calendar').click()
  await page.locator('.grid').waitFor()
  expect(server.sets()).toBe(1)
  const periods = (await stored(page)).periods

  await installed(page)
  await deleteEverything(page)
  expect(server.sets()).toBe(0)
  await expectNoEntriesCached(page)

  // Another backup of the same code is what a lost phone leaves behind: put one back, then restore it.
  await button(page, 'Start again').click()
  await button(page, 'English').click()
  await button(page, 'Start new').click()
  await page.getByRole('heading', { name: 'Choose your theme' }).waitFor()
  await put(page, { doc: { ...demoDoc(), periods }, meta: { backupCode: code } })
  await page.goto('/settings/backup')
  await expect.poll(() => server.sets()).toBe(1)
  await page.evaluate(() => indexedDB.deleteDatabase('ovary-action'))
  await page.goto('/')
  await button(page, 'English').click()
  await button(page, 'Restore with a recovery code').click()
  await page.getByLabel('Recovery code').fill(code)
  await button(page, 'Find backups').click()
  await button(page, 'Restore').click()
  await page.locator('.grid').waitFor()
  expect((await stored(page)).periods).toEqual(periods)
})

test('the theme step shows a choice at once, keeps it, and can be passed by', async ({ page }) => {
  await page.goto('/')
  await button(page, 'English').click()
  await button(page, 'Start new').click()
  const radio = (name: string) => page.getByRole('radio', { name })
  await expect(radio('Watercolour')).toBeChecked()
  const ground = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor)
  const before = await ground()
  await radio('Autumn').check()
  await expect.poll(ground).not.toBe(before)
  await expect.poll(async () => (await stored(page)).settings.theme).toBe('autumn')
  await radio('Follow the seasons').check()
  await expect(page.locator('.hero')).toContainText('Winter')
  await page.reload()
  await expect(radio('Follow the seasons')).toBeChecked()
  await button(page, 'Next').click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Your past periods')
})

test('restore from a saved file, then undo', async ({ page }) => {
  await seed(page, demoDoc())
  const full = await circle(page)
  const code = await backUp(page)
  const [download] = await Promise.all([page.waitForEvent('download'), button(page, 'Save the locked file elsewhere').click()])
  const file = await download.path()
  await put(page, { doc: { ...demoDoc(), periods: demoDoc().periods.slice(0, 2) } })
  await page.goto('/')
  const few = await circle(page)
  expect(few).not.toBe(full)
  const restore = async () => {
    await settings(page, 'Backup')
    await page.getByLabel('Recovery code').fill(code)
    await page.locator('input[type=file]').setInputFiles(file)
    // The second time, this follows close on Undo.
    await pastSecondTap(page)
    await button(page, 'Restore').click()
    await expect(page.getByText('Restored.', { exact: true })).toBeVisible()
  }
  await restore()
  expect((await stored(page)).periods).toHaveLength(6)
  await button(page, 'Undo restore').click()
  await expect(page.getByText('Undone.')).toBeVisible()
  expect((await stored(page)).periods).toHaveLength(2)
  expect(await circle(page)).toBe(few)
  await restore()
  expect(await circle(page)).toBe(full)
})

test('delete leaves nothing of the old settings on the screen', async ({ page }) => {
  const doc = demoDoc()
  doc.settings.language = 'pl'
  await seed(page, doc)
  await page.goto('/settings/delete')
  await expect(page.locator('html')).toHaveAttribute('lang', 'pl')
  await page.getByLabel('Wpisz USUŃ, żeby potwierdzić').fill('usuń')
  await button(page, 'Usuń wszystko').click()
  await expect(page.getByText('Wszystko usunięte.')).toBeVisible()
  // The language went with the entries; this tab has to notice that without a page load.
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
})

test('delete with the server gone wipes at once and finishes when it is back', async ({ page, context, server }) => {
  await seed(page, demoDoc())
  await backUp(page)
  await installed(page)
  server.down()
  await deleteEverything(page)
  expect(await meta<string[]>(page, 'deleteTokens')).toHaveLength(1)
  await expectNoEntriesCached(page)
  expect(server.sets()).toBe(1)

  server.set()
  await page.close()
  const again = await context.newPage()
  await again.goto('/')
  await expect(again.getByText('The old backups are now removed.')).toBeVisible()
  expect(server.sets()).toBe(0)
})

test('delete also empties a second tab', async ({ page, context }) => {
  await seed(page, demoDoc())
  const other = await context.newPage()
  await other.goto('/log')
  await other.locator('textarea').pressSequentially('gone')
  await deleteEverything(page)
  await other.waitForURL('**/start')
  expect(await stored(page)).toBeUndefined()
})

test('an import says what it cannot read, and can be undone', async ({ page }) => {
  await seed(page, demoDoc())
  const had = (await stored(page)).periods
  await settings(page, 'Import past dates')
  await page
    .locator('input[type=file]')
    .setInputFiles(csv('\uFEFFPoczątek;Koniec\r\n02/03/2026;06/03/2026\r\n30/03/2026;\r\nnope;\r\n01/01/2027;\r\n'))
  await page.getByRole('radio', { name: 'Day, then month' }).check()
  await expect(page.getByText('Line 4:')).toBeVisible()
  await expect(button(page, 'Import 2 periods')).toBeDisabled()
  await page.getByRole('checkbox', { name: 'Leave these lines out' }).check()
  await button(page, 'Import 2 periods').click()
  await expect(page.getByText('Imported: 2 periods.')).toBeVisible()
  expect((await stored(page)).periods).toHaveLength(had.length + 2)
  await button(page, 'Undo').click()
  await expect(page.getByText('Import undone.')).toBeVisible()
  expect((await stored(page)).periods).toEqual(had)
})

for (const undone of [false, true]) {
  test(`a newer backup from another phone stops the upload and can be taken${undone ? ', and undone' : ''}`, async ({ page, browser, watch }, info) => {
    await seed(page, demoDoc())
    const code = await backUp(page)
    const context = await browser.newContext(info.project.use)
    await watch(context)
    const second = await context.newPage()
    await seed(second, { ...demoDoc(), periods: demoDoc().periods.slice(0, 3), days: {} })
    await put(second, { meta: { backupCode: code } })
    await second.reload()
    const few = await circle(second)
    await expect(second.getByText('There is a newer backup from another phone.')).toBeVisible()
    await link(second, 'Open backup').click()
    await button(second, 'Restore the newer backup').click()
    await expect(second.getByText('Restored.', { exact: true })).toBeVisible()
    expect((await stored(second)).periods).toHaveLength(6)
    if (undone) {
      await button(second, 'Undo restore').click()
      await expect(second.getByText('Undone.')).toBeVisible()
      expect(await circle(second)).toBe(few)
    } else expect(await circle(second)).not.toBe(few)
    await context.close()
  })
}

test('a newer backup from another phone can be turned down for what is on this one', async ({ page, browser, watch }, info) => {
  await seed(page, demoDoc())
  const code = await backUp(page)
  const context = await browser.newContext(info.project.use)
  await watch(context)
  const second = await context.newPage()
  await seed(second, { ...demoDoc(), periods: demoDoc().periods.slice(0, 3), days: {} })
  await put(second, { meta: { backupCode: code } })
  await second.reload()
  await link(second, 'Open backup').click()
  await button(second, 'Keep what is on this phone').click()
  await expect(second.getByText('Backup saved and checked.')).toBeVisible()
  await expect(second.getByText('There is a newer backup from another phone.')).toHaveCount(0)
  expect((await stored(second)).periods).toHaveLength(3)
  // Now the newest on the server, so the first phone is the one behind.
  await page.getByLabel('Recovery code').fill(code)
  await button(page, 'Find backups').click()
  await expect(page.locator('.card').getByText('3 periods,')).toBeVisible()
  await context.close()
})

test('both exports hand over the entries', async ({ page }) => {
  await seed(page, demoDoc())
  await settings(page, 'Export everything')
  const save = async (name: string) => {
    const [download] = await Promise.all([page.waitForEvent('download'), button(page, name).click()])
    return { name: download.suggestedFilename(), text: await readFile(await download.path(), 'utf8') }
  }
  const json = await save('Everything (JSON)')
  expect(json.name).toBe('ovary-action-2026-12-10.json')
  expect(JSON.parse(json.text)).toEqual(await stored(page))
  const csv = await save('For a spreadsheet (CSV)')
  expect(csv.name).toBe('ovary-action-2026-12-10.csv')
  expect(csv.text).toContain('2026-11-27')
  expect(csv.text).toContain('Good run this morning.')
})

test('a new code replaces the old backups once it is typed back', async ({ page, server }) => {
  await seed(page, demoDoc())
  const old = await backUp(page)
  await button(page, 'Make a new code').click()
  await pastSecondTap(page)
  await button(page, 'Yes, make a new code').click()
  await expect(page.getByText('New code made.')).toBeVisible()
  const code = await meta(page, 'backupCode')
  expect(code).not.toBe(old)
  expect(server.sets()).toBe(2)
  await button(page, 'I have it saved').click()
  await page.getByLabel('Type the code to check you have it').fill(code)
  await button(page, 'Check').click()
  await expect.poll(() => server.sets()).toBe(1)
  await expect(page.getByText('New code made.')).toHaveCount(0)
})

test('an older version can be restored, also after one that answers late', async ({ page, server }) => {
  await seed(page, demoDoc())
  const code = await backUp(page)
  await put(page, { doc: { ...demoDoc(), periods: demoDoc().periods.slice(0, 2) } })
  await page.reload()
  await button(page, 'Back up now').click()
  await expect(page.getByText('Backup saved and checked.')).toBeVisible()
  await page.getByLabel('Recovery code').fill(code)
  await button(page, 'Find backups').click()
  await expect(page.locator('.card').getByText('2 periods,')).toBeVisible()
  const choose = page.getByLabel('Choose a backup')
  const oldest = await choose.locator('option').last().getAttribute('value')
  let answer = () => {}
  const held = new Promise<void>((done) => (answer = done))
  server.set((path) => (path.endsWith(`?version=${oldest}`) ? held : 'pass'))
  await choose.selectOption({ index: 1 })
  await choose.selectOption({ index: 0 })
  await expect(page.locator('.card').getByText('2 periods,')).toBeVisible()
  const late = page.waitForResponse((r) => r.url().endsWith(`?version=${oldest}`))
  answer()
  await late
  // Long enough for the late answer to be opened and shown.
  await page.waitForTimeout(500)
  await expect(page.locator('.card').getByText('2 periods,')).toBeVisible()
  server.set()
  await choose.selectOption({ index: 1 })
  await expect(page.locator('.card').getByText('6 periods,')).toBeVisible()
  await button(page, 'Restore').click()
  await expect(page.getByText('Restored.', { exact: true })).toBeVisible()
  expect((await stored(page)).periods).toHaveLength(6)
})

test('the backup page lists the backups on the server, and says when it cannot', async ({ page, server }) => {
  await seed(page, demoDoc())
  await backUp(page)
  const list = page.locator('#backups li')
  await expect(page.getByRole('heading', { name: 'Backups on your home server: 1' })).toBeVisible()
  for (let n = 2; n <= 6; n++) {
    await put(page, { doc: { ...demoDoc(), periods: demoDoc().periods.slice(0, n - 1) } })
    await page.reload()
    await button(page, 'Back up now').click()
    await expect(page.getByRole('heading', { name: `Backups on your home server: ${n}` })).toBeVisible()
  }
  await expect(list).toHaveCount(5)
  await button(page, 'Show all').click()
  await expect(list).toHaveCount(6)
  await button(page, 'Show fewer').click()
  await expect(list).toHaveCount(5)

  server.down()
  await page.reload()
  await expect(page.getByText("The list of backups can't be loaded right now.")).toBeVisible()
  await expect(list).toHaveCount(0)
  await expect(button(page, 'Back up now')).toBeEnabled()
})

test('a setting that could not be saved goes back, and can be tried again', async ({ page }) => {
  await seed(page, demoDoc())
  await page.goto('/settings')
  const sex = page.getByRole('switch', { name: 'Show unprotected sex' })
  const theme = page.getByLabel('Theme')
  await expect(sex).not.toBeChecked()
  await page.evaluate(() => {
    const real = IDBDatabase.prototype.transaction
    const full = function (this: IDBDatabase, ...args: Parameters<typeof real>) {
      if (args[1] === 'readwrite') throw new DOMException('made up', 'QuotaExceededError')
      return real.apply(this, args)
    }
    IDBDatabase.prototype.transaction = full
    ;(window as { mend?: () => void }).mend = () => void (IDBDatabase.prototype.transaction = real)
  })
  await theme.selectOption('winter')
  await expect(page.getByRole('alert')).toBeInViewport()
  await expect(page.getByRole('alert')).toContainText("That couldn't be saved. Try again.")
  await expect(theme).toHaveValue('watercolour')
  await sex.click()
  await expect(sex).not.toBeChecked()
  await page.getByLabel('Birth control').selectOption('condoms')
  await expect(page.getByLabel('Birth control')).toHaveValue('')
  const year = page.getByLabel('Birth year')
  await year.fill('1995')
  await year.blur()
  await expect(year).toHaveValue('')

  await page.evaluate(() => (window as { mend?: () => void }).mend!())
  await theme.selectOption('winter')
  await expect(page.getByRole('alert')).toHaveCount(0)
  await sex.click()
  await expect(sex).toBeChecked()
  await year.fill('1995')
  await year.blur()
  await expect.poll(async () => (await stored(page)).settings).toMatchObject({ theme: 'winter', showSex: true, birthYear: 1995 })
})

test('a double tap on Make a new code only asks', async ({ page }) => {
  await seed(page, demoDoc())
  const code = await backUp(page)
  await button(page, 'Make a new code').dblclick()
  await expect(button(page, 'Yes, make a new code')).toBeVisible()
  await pastSecondTap(page)
  await expect(button(page, 'Yes, make a new code')).toBeVisible()
  expect(await stored<string>(page, 'backupCode', 'meta')).toBe(code)
})
