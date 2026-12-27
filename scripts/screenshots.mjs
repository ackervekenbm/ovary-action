// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

// Regenerates the README screenshots in docs/screenshots/ from the made-up document in
// src/lib/data/demo.ts, on a fixed day, against the built app with an empty data folder of its own:
//
//   npm run build
//   npx playwright install chromium
//   npm run screenshots
import { spawn } from 'node:child_process'
import { mkdir, mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'
import { demoDoc } from '../src/lib/data/demo.ts'

const PORT = 3992
const APP = `http://localhost:${PORT}`
const NOW = new Date('2026-12-09T09:41:00')
const root = fileURLToPath(new URL('..', import.meta.url))
const out = join(root, 'docs/screenshots')

const calendar = async () => {}
const tab = (path) => async (page) => {
  await page.locator(`nav a[href="${path}"]`).click()
  await page.waitForURL(`**${path}`)
}
const press = (page, name) => page.getByRole('button', { name, exact: true }).click()
const themeStep = async (page) => {
  await press(page, 'English')
  await press(page, 'Start new')
  await page.getByRole('radio').first().waitFor()
}
// name, colour scheme, settings that differ from the demo's (none: a new phone), what to do after opening
const SHOTS = [
  ['calendar-light', 'light', {}, calendar],
  ['calendar-dark', 'dark', {}, calendar],
  [
    'day',
    'light',
    {},
    async (page) => {
      await page.locator('.cards a').first().click()
      await page.waitForURL('**/day')
    },
  ],
  ['insights', 'light', {}, tab('/insights')],
  [
    'doctor',
    'light',
    {},
    async (page) => {
      await tab('/doctor')(page)
      // The page that is saved as a PDF, below the choices.
      await page.getByRole('heading', { name: 'Menstrual cycle summary' }).evaluate((h) => {
        h.scrollIntoView()
        scrollBy(0, -24)
      })
    },
  ],
  ['theme-autumn', 'light', { theme: 'autumn' }, calendar],
  ['theme-winter-dark', 'dark', { theme: 'winter' }, calendar],
  ['calendar-polish', 'light', { theme: 'summer', language: 'pl', weekStart: 1 }, calendar],
  ['start', 'light', null, calendar],
  ['start-theme', 'light', null, themeStep],
  [
    'start-theme-dark',
    'dark',
    null,
    async (page) => {
      await themeStep(page)
      await page.getByRole('radio', { name: 'Spring' }).check()
      await page.locator('.hero', { hasText: 'Spring' }).waitFor()
    },
  ],
  [
    'start-periods',
    'light',
    null,
    async (page) => {
      await themeStep(page)
      await press(page, 'Next')
      await page.getByRole('heading', { name: 'Your past periods' }).waitFor()
    },
  ],
]

const data = await mkdtemp(join(tmpdir(), 'ovary-screenshots-'))
const server = spawn(process.execPath, ['build'], {
  cwd: root,
  env: { PATH: process.env.PATH, PORT: String(PORT), ORIGIN: APP, DATA_DIR: data },
  stdio: 'inherit',
})
let browser
try {
  for (let i = 0; !(await fetch(`${APP}/healthz`).catch(() => null))?.ok; i++) {
    if (i === 50 || server.exitCode !== null) throw new Error('The app did not start. Run npm run build first.')
    await new Promise((done) => setTimeout(done, 200))
  }
  await mkdir(out, { recursive: true })
  browser = await chromium.launch()
  for (const [name, colorScheme, settings, go] of SHOTS) {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 1,
      hasTouch: true,
      colorScheme,
      reducedMotion: 'reduce',
      locale: 'en-GB',
    })
    await context.clock.setFixedTime(NOW)
    const page = await context.newPage()
    page.on('pageerror', (error) => console.error('page error:', error.message))
    await page.goto(APP)
    // The language step: the database exists by now.
    await page.getByRole('button', { name: 'Polski' }).waitFor()
    if (settings) {
      const doc = demoDoc()
      doc.settings = { ...doc.settings, language: 'en', ...settings }
      // As a phone that has been through first start.
      await page.evaluate(async (doc) => {
        const db = await new Promise((done) => {
          const open = indexedDB.open('ovary-action')
          open.onsuccess = () => done(open.result)
        })
        const tx = db.transaction(['doc', 'meta'], 'readwrite')
        tx.objectStore('doc').put(doc, 'current')
        tx.objectStore('meta').put(true, 'started')
        await new Promise((done) => (tx.oncomplete = done))
        db.close()
      }, doc)
      await page.goto(APP, { waitUntil: 'networkidle' })
      await page.locator('.grid').waitFor()
    }
    await go(page)
    await page.evaluate(() => document.fonts.ready)
    await page.screenshot({ path: join(out, `${name}.png`) })
    console.log('wrote', `${name}.png`)
    await context.close()
  }
} finally {
  await browser?.close()
  server.kill()
  await rm(data, { recursive: true, force: true })
}
