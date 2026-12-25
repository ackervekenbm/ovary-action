// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

// The typical hormone curve over one cycle: one shape for the small card and the chart.
// Source: the texts under `day` in i18n/en.ts. It is typical, never measured in her.
import type { Analysis, DayInfo } from './cycle/analyse.ts'

// Drawn in a box of 74 by 38, from x 2 (day 1) to x 74 (the next day 1).
export const BOX = { width: 74, height: 38 }
export const OESTROGEN = 'M2 32C16 31 20 5 30 5s8 20 16 18 10-7 14-7 8 10 12 14'
export const PROGESTERONE = 'M2 35c30 0 32-1 40-15s18-14 30 14'
export const curveX = (position: number) => 2 + position * 72
// Just after the oestrogen peak.
export const OVULATION = 32 / 72

// Where a cycle day falls, from 0 to 1. Ovulation is estimated 14 days before the next period.
export function dayPosition(day: number, length: number): number {
  const ovulation = Math.max(length - 14, 2)
  const at =
    day <= ovulation
      ? ((day - 1) / (ovulation - 1)) * OVULATION
      : OVULATION + ((day - ovulation) / (length - ovulation)) * (1 - OVULATION)
  return Math.min(Math.max(at, 0), 1)
}

export function curvePosition(info: DayInfo, a: Analysis): number | null {
  if (!info.phase || info.phase === 'overdue' || !info.cycleDay) return null
  return dayPosition(info.cycleDay, info.length ?? a.median ?? 28)
}
