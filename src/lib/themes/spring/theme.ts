// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

import type { Theme } from '../index.ts'
import Art from './Art.svelte'

export default {
  id: 'spring',
  name: { en: 'Spring', pl: 'Wiosna' },
  season: 'spring',
  light: {
    bg: '#fbfcf5',
    surface: '#ffffff',
    soft: '#f0f4e4',
    ink: '#262b22',
    muted: '#4f5749',
    line: '#dfe5d2',
    accent: '#41702f',
    onAccent: '#ffffff',
    ring: '#c6dda3',
    period: '#fad0c6',
    periodLine: '#cd6450',
    today: '#a62f45',
    onToday: '#ffffff',
    fertile: '#e8e2f9',
    fertileStrong: '#d3c8f3',
    fertileLine: '#8f79cf',
    fertileInk: '#6448ab',
    danger: '#a62f45',
  },
  dark: {
    bg: '#141812',
    surface: '#1e241b',
    soft: '#1e241b',
    ink: '#eef2e8',
    muted: '#b3bba9',
    line: '#353d30',
    accent: '#a9d18a',
    onAccent: '#14230c',
    ring: '#55713f',
    period: '#67302c',
    periodLine: '#d67f70',
    today: '#ffa08f',
    onToday: '#37100a',
    fertile: '#322b52',
    fertileStrong: '#453b73',
    fertileLine: '#8c7dcb',
    fertileInk: '#beb0f8',
    danger: '#ffa08f',
  },
  Art,
} satisfies Theme
