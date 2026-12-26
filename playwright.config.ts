// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

// Against the built app: `npm run build && npm run test:e2e`. WebKit stands in for her iPhone.
import { defineConfig, devices } from '@playwright/test'

const viewport = { width: 390, height: 844 }

export default defineConfig({
  testDir: 'e2e',
  globalSetup: './e2e/releases.ts',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: { locale: 'en-GB', timezoneId: 'Europe/Warsaw', trace: 'retain-on-failure' },
  projects: [
    { name: 'webkit', use: { ...devices['iPhone 14'], viewport } },
    { name: 'chromium', use: { ...devices['Desktop Chrome'], viewport, hasTouch: true } },
  ],
})
