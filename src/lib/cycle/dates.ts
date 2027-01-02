// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

// Local calendar days as YYYY-MM-DD. The arithmetic runs in UTC, so no time zone or clock change can shift a day.

const DAY = 86_400_000
const utc = (date: string) => Date.parse(`${date}T00:00:00Z`)
const format = (year: number, month: number, day: number) =>
  `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`

export const today = (now = new Date()): string => format(now.getFullYear(), now.getMonth() + 1, now.getDate())

export const addDays = (date: string, n: number): string => new Date(utc(date) + n * DAY).toISOString().slice(0, 10)

// The same day n calendar months earlier, or the last day of that month if it is shorter.
export const monthsBefore = (date: string, n: number): string => {
  const [year, month, day] = date.split('-').map(Number) as [number, number, number]
  const last = new Date(Date.UTC(year, month - n, 0)).getUTCDate()
  return new Date(Date.UTC(year, month - 1 - n, Math.min(day, last))).toISOString().slice(0, 10)
}

export const daysBetween = (from: string, to: string): number => Math.round((utc(to) - utc(from)) / DAY)

// A year typed with two digits becomes 0026. No entry is that old.
export const tooOld = (date: string): boolean => date < '1900'

// The round trip catches days that do not exist, such as 30 February.
export const isDate = (s: string): boolean =>
  /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(utc(s)) && addDays(s, 0) === s
