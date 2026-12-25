// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

import type { Theme } from '../index.ts'
import Art from './Art.svelte'

export default {
  id: 'plain',
  name: { en: 'Plain', pl: 'Prosty' },
  light: {
    bg: '#faf9f6',
    surface: '#ffffff',
    soft: '#f0efe9',
    ink: '#23282a',
    muted: '#545a5a',
    line: '#dedcd3',
    accent: '#2d6658',
    onAccent: '#ffffff',
    ring: '#c3d6cc',
    period: '#f7cfc4',
    periodLine: '#c96a52',
    today: '#23282a',
    onToday: '#ffffff',
    fertile: '#dbe8f3',
    fertileStrong: '#bcd5ea',
    fertileLine: '#5489b4',
    fertileInk: '#2c628f',
    danger: '#a8321c',
  },
  dark: {
    bg: '#171a19',
    surface: '#212524',
    soft: '#212524',
    ink: '#eef1ee',
    muted: '#b3bab6',
    line: '#363c3a',
    accent: '#8fcdb9',
    onAccent: '#0e241d',
    ring: '#3f6458',
    period: '#6a3125',
    periodLine: '#d5806a',
    today: '#eef1ee',
    onToday: '#171a19',
    fertile: '#22384a',
    fertileStrong: '#2b4a67',
    fertileLine: '#6b9dc6',
    fertileInk: '#a3cdf0',
    danger: '#ff9d86',
  },
  Art,
} satisfies Theme
