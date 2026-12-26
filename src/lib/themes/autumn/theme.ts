// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

import type { Theme } from '../index.ts'
import Art from './Art.svelte'

export default {
  id: 'autumn',
  name: { en: 'Autumn', pl: 'Jesień' },
  season: 'autumn',
  light: {
    bg: '#fbf6ec',
    surface: '#fffcf5',
    soft: '#f3eadb',
    ink: '#2e241d',
    muted: '#5b4d42',
    line: '#e5d8c3',
    accent: '#95411f',
    onAccent: '#ffffff',
    ring: '#e2bd84',
    period: '#f3c9bb',
    periodLine: '#bf5a43',
    today: '#93213a',
    onToday: '#ffffff',
    fertile: '#dbe3f0',
    fertileStrong: '#c0cfe6',
    fertileLine: '#6582b0',
    fertileInk: '#3c5a8c',
    danger: '#93213a',
  },
  dark: {
    bg: '#1b1512',
    surface: '#271f1a',
    soft: '#271f1a',
    ink: '#f5ece0',
    muted: '#c2b3a3',
    line: '#41352c',
    accent: '#efa673',
    onAccent: '#331506',
    ring: '#85592f',
    period: '#6b2b26',
    periodLine: '#d67d6b',
    today: '#ff9c92',
    onToday: '#3a0c0a',
    fertile: '#293750',
    fertileStrong: '#334564',
    fertileLine: '#7b97c8',
    fertileInk: '#b3cbf5',
    danger: '#ff9c92',
  },
  Art,
} satisfies Theme
