// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

import type { Theme } from '../index.ts'
import Art from './Art.svelte'

export default {
  id: 'watercolour',
  name: { en: 'Watercolour', pl: 'Akwarela' },
  light: {
    bg: '#ffffff',
    surface: '#ffffff',
    soft: '#f4f7fa',
    ink: '#25262e',
    muted: '#545761',
    line: '#e3e7ec',
    accent: '#3b6c9c',
    onAccent: '#ffffff',
    ring: '#b5d6e8',
    period: '#fccdd4',
    periodLine: '#d66a7f',
    today: '#b5174b',
    onToday: '#ffffff',
    fertile: '#e4e3fd',
    fertileStrong: '#cbc8fa',
    fertileLine: '#8a80dc',
    fertileInk: '#5d54bd',
    danger: '#b5174b',
  },
  dark: {
    bg: '#15171e',
    surface: '#1f222b',
    soft: '#1f222b',
    ink: '#eef0f5',
    muted: '#b0b5c1',
    line: '#343945',
    accent: '#8fbfe6',
    onAccent: '#10202e',
    ring: '#47708c',
    period: '#6b2a3a',
    periodLine: '#d07a8d',
    today: '#ff8fab',
    onToday: '#33060f',
    fertile: '#302e5c',
    fertileStrong: '#423e80',
    fertileLine: '#7f78cf',
    fertileInk: '#b5afff',
    danger: '#ff8fab',
  },
  Art,
} satisfies Theme
