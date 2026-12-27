// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

import { describe, expect, it } from 'vitest'
import { colours, themeFor, themes, type Palette, type Theme } from './index.ts'
import { seasonOn, type Season } from './season.ts'

const channel = (hex: string, at: number) => {
  const c = parseInt(hex.slice(at, at + 2), 16) / 255
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
}
const luminance = (hex: string) => 0.2126 * channel(hex, 1) + 0.7152 * channel(hex, 3) + 0.0722 * channel(hex, 5)
// WCAG 2 contrast, 1 to 21.
function contrast(a: string, b: string) {
  const [dark, light] = [luminance(a), luminance(b)].sort((x, y) => x - y)
  return (light + 0.05) / (dark + 0.05)
}

type Colour = keyof Palette
const pairs = (texts: Colour[], grounds: Colour[], least: number) =>
  texts.flatMap((text) => grounds.map((ground) => [text, ground, least] as const))
const readable = [
  ...pairs(['ink', 'muted', 'accent', 'danger'], ['bg', 'surface', 'soft'], 4.5),
  // Muted: days of the month before or after, inside a band.
  ...pairs(['ink', 'muted'], ['period', 'fertile', 'fertileStrong'], 4.5),
  ...pairs(['onAccent'], ['accent'], 4.5),
  ...pairs(['onToday'], ['today'], 4.5),
  ...pairs(['periodLine', 'fertileLine'], ['bg'], 3),
  ...pairs(['fertileInk'], ['bg', 'fertile', 'fertileStrong'], 3),
]

it('measures contrast', () => {
  expect(contrast('#000000', '#ffffff')).toBeCloseTo(21)
  expect(contrast('#777777', '#ffffff')).toBeCloseTo(4.48, 2)
})

describe('themes', () => {
  it('finds the theme folders, in the order they are offered', () => {
    const ids = themes.map((t) => t.id)
    expect(ids).toEqual(['watercolour', 'plain', 'spring', 'summer', 'autumn', 'winter'])
    expect(new Set(ids).size).toBe(ids.length)
  })

  const palettes = themes.flatMap((t) => [
    [`${t.id}, light`, t.light] as const,
    [`${t.id}, dark`, t.dark] as const,
  ])

  it.each(palettes)('%s has every colour', (_, palette) => {
    expect(Object.keys(palette).sort()).toEqual([...colours].sort())
    for (const [name, value] of Object.entries(palette)) expect(value, name).toMatch(/^#[0-9a-f]{6}$/i)
  })

  it.each(palettes)('%s is readable', (_, palette) => {
    for (const [text, ground, least] of readable)
      expect(contrast(palette[text], palette[ground]), `${text} on ${ground}`).toBeGreaterThanOrEqual(least)
  })
})

it.each([
  ['2026-02-28', 'winter'],
  ['2026-03-01', 'spring'],
  ['2026-05-31', 'spring'],
  ['2026-06-01', 'summer'],
  ['2026-08-31', 'summer'],
  ['2026-09-01', 'autumn'],
  ['2026-11-30', 'autumn'],
  ['2026-12-01', 'winter'],
])('%s is in %s', (date, season) => expect(seasonOn(date)).toBe(season))

describe('themeFor', () => {
  const made = (id: string, season?: Season) => ({ ...themes[0], id, season }) as Theme
  const some = [made('frost', 'winter'), made('watercolour')]

  it('gives the chosen theme, on any date', () => {
    expect(themeFor('plain', '2026-12-25').id).toBe('plain')
    expect(themeFor('frost', '2026-07-01', some).id).toBe('frost')
  })

  it.each([
    ['2026-04-10', 'spring'],
    ['2026-07-10', 'summer'],
    ['2026-10-10', 'autumn'],
    ['2026-12-10', 'winter'],
  ])('has a theme for %s', (date, id) => expect(themeFor('seasons', date).id).toBe(id))

  it('gives watercolour for an unknown id', () => expect(themeFor('gone', '2026-12-25').id).toBe('watercolour'))

  it('follows the seasons, with watercolour for a season that has no theme', () => {
    expect(themeFor('seasons', '2026-12-01', some).id).toBe('frost')
    expect(themeFor('seasons', '2026-11-30', some).id).toBe('watercolour')
  })
})
