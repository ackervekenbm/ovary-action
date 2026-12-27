// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

// Every folder here with a theme.ts is a theme; nothing else has to know about it.
import type { Component } from 'svelte'
import { seasonOn, seasons, type Season } from './season.ts'

// Colours as #rrggbb. Each one becomes a CSS variable of the same name, such as --onAccent.
export const colours = [
  'bg',
  'surface',
  'soft',
  'ink',
  'muted',
  'line',
  'accent',
  'onAccent',
  'ring',
  'period',
  'periodLine',
  'today',
  'onToday',
  'fertile',
  'fertileStrong',
  'fertileLine',
  'fertileInk',
  'danger',
] as const
export type Palette = Record<(typeof colours)[number], string>

export type Theme = {
  id: string
  name: { en: string; pl: string }
  light: Palette
  dark: Palette
  // Fills the box it is put in, behind the circle. Decoration only.
  Art: Component
  season?: Season
  // A CSS family for headings and numbers, from an @font-face in a style sheet that theme.ts imports.
  font?: string
}

// Watercolour first, then those without a season, then spring to winter.
const place = (t: Theme) => (t.id === 'watercolour' ? -2 : t.season ? seasons.indexOf(t.season) : -1)
export const themes: Theme[] = Object.values(
  import.meta.glob<Theme>('./*/theme.ts', { eager: true, import: 'default' }),
).sort((a, b) => place(a) - place(b))

// 'seasons' follows the date. Anything unknown, also a season without a theme, gives watercolour.
export function themeFor(setting: string, date: string, from = themes): Theme {
  const wanted = (t: Theme) => (setting === 'seasons' ? t.season === seasonOn(date) : t.id === setting)
  return from.find(wanted) ?? from.find((t) => t.id === 'watercolour')!
}
