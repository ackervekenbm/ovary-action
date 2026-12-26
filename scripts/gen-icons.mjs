// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

// Writes every app icon from the one drawing below: an ovary flexing its arms, with a sweatband and a wink.
// Run `npm run icons` after changing the drawing, and commit what it writes to static/. The phone keeps every
// file in static/, so they stay small. Needs a browser once: npx playwright install chromium
import { mkdir, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'

const out = (name) => fileURLToPath(new URL(`../static/${name}`, import.meta.url))

const SKY = '#b5d6e8'
const INK = '#25262e'
const BODY = '#f58f7c'
const GLOW = '#ffb8a6'
const BAND = '#3b6c9c'

const arm = `
    <path d="M200 266C182 256 170 246 160 232C142 200 100 206 98 248L106 188C132 176 136 140 112 124C88 108 50 116 48 148C47 162 50 172 57 182C42 212 28 240 26 270C25 306 50 326 88 326C126 326 160 318 200 326Z" fill="${BODY}"/>
    <path d="M50 152Q70 142 82 154Q92 166 82 178M112 270Q132 288 154 274" fill="none" stroke-width="12"/>`
// Thick lines and few of them, so that it still reads at 32 px.
const drawing = `
  <g stroke="${INK}" stroke-width="18" stroke-linecap="round" stroke-linejoin="round">${arm}
    <g transform="matrix(-1 0 0 1 512 0)">${arm}
    </g>
    <path d="M222 392V436H200M290 392V436H312" fill="none" stroke-width="22"/>
    <path d="M250 146C306 144 352 196 358 268C364 346 322 404 256 404C190 404 148 346 154 268C160 202 196 148 250 146Z" fill="${BODY}"/>
  </g>
  <g fill="${GLOW}">
    <circle cx="206" cy="346" r="15"/>
    <circle cx="242" cy="374" r="10"/>
    <circle cx="304" cy="352" r="18"/>
  </g>
  <path d="M170 204Q256 168 342 204L352 240Q256 204 160 240Z" fill="${BAND}" stroke="${INK}" stroke-width="14" stroke-linejoin="round"/>
  <g fill="none" stroke="${INK}" stroke-width="15" stroke-linecap="round" stroke-linejoin="round">
    <path d="M222 262V274" stroke-width="24"/>
    <path d="M280 272Q294 256 310 270"/>
    <path d="M222 308Q262 340 292 300"/>
  </g>`

const svg = (body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">${body}\n</svg>\n`
const tile = (rx, scale) =>
  svg(`
  <rect width="512" height="512" rx="${rx}" fill="${SKY}"/>
  <g transform="translate(256 256) scale(${scale}) translate(-256 -278)">${drawing}
  </g>`)

const rounded = tile(112, 0.99)

await mkdir(out('icons'), { recursive: true })
await writeFile(out('favicon.svg'), rounded)

const browser = await chromium.launch()
const png = async (source, size, name) => {
  const page = await browser.newPage({ viewport: { width: size, height: size } })
  await page.setContent(`<style>body{margin:0}svg{display:block;width:100vw}</style>${source}`)
  await page.screenshot({ path: out(name), omitBackground: source === rounded })
  await page.close()
}
await png(rounded, 192, 'icons/icon-192.png')
await png(rounded, 512, 'icons/icon-512.png')
// Full-bleed, with the drawing inside the circle that phones may cut out.
await png(tile(0, 0.76), 512, 'icons/icon-512-maskable.png')
await png(tile(0, 0.95), 180, 'apple-touch-icon.png')
await browser.close()
console.log('wrote favicon.svg, apple-touch-icon.png, icons/icon-192.png, icon-512.png, icon-512-maskable.png')
