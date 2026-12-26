// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

import type { Theme } from '../index.ts'
import Art from './Art.svelte'

export default {
  id: 'winter',
  name: { en: 'Winter', pl: 'Zima' },
  season: 'winter',
  light: {
    bg: '#f8fbfe',
    surface: '#ffffff',
    soft: '#ecf2f8',
    ink: '#1d2735',
    muted: '#4b5767',
    line: '#dae4ee',
    accent: '#2c567f',
    onAccent: '#ffffff',
    ring: '#bcd3e6',
    period: '#f9cbd3',
    periodLine: '#cc5a74',
    today: '#a11d3f',
    onToday: '#ffffff',
    fertile: '#dcdffb',
    fertileStrong: '#c3c8f6',
    fertileLine: '#7279cd',
    fertileInk: '#4a50a8',
    danger: '#a11d3f',
  },
  dark: {
    bg: '#0d1422',
    surface: '#172033',
    soft: '#172033',
    ink: '#ebf1fa',
    muted: '#a9b6ca',
    line: '#2a3750',
    accent: '#a5c8f0',
    onAccent: '#0b1e35',
    ring: '#6f8db0',
    period: '#64283d',
    periodLine: '#d47890',
    today: '#ff94ae',
    onToday: '#360713',
    fertile: '#2b2f66',
    fertileStrong: '#3a4088',
    fertileLine: '#7f88dc',
    fertileInk: '#b9c0ff',
    danger: '#ff94ae',
  },
  Art,
} satisfies Theme
