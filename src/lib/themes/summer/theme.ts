// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

import type { Theme } from '../index.ts'
import Art from './Art.svelte'

export default {
  id: 'summer',
  name: { en: 'Summer', pl: 'Lato' },
  season: 'summer',
  light: {
    bg: '#fffdf8',
    surface: '#ffffff',
    soft: '#f6f1e4',
    ink: '#1f2b33',
    muted: '#4c5860',
    line: '#e8e1d0',
    accent: '#0f6a7a',
    onAccent: '#ffffff',
    ring: '#f8d568',
    period: '#ffd0c2',
    periodLine: '#d4614a',
    today: '#c02f3c',
    onToday: '#ffffff',
    fertile: '#d5ebf6',
    fertileStrong: '#b3d9ee',
    fertileLine: '#3f8fbd',
    fertileInk: '#1c668f',
    danger: '#b82a37',
  },
  dark: {
    bg: '#0f1a20',
    surface: '#18262e',
    soft: '#18262e',
    ink: '#eef4f4',
    muted: '#abbac0',
    line: '#2d3f48',
    accent: '#6fd0d6',
    onAccent: '#04252a',
    ring: '#b5913a',
    period: '#6e2f2a',
    periodLine: '#dd7d6b',
    today: '#ff9a86',
    onToday: '#3b0d08',
    fertile: '#173c55',
    fertileStrong: '#1d4c6b',
    fertileLine: '#5b9ecb',
    fertileInk: '#98d2f5',
    danger: '#ff9a86',
  },
  Art,
} satisfies Theme
