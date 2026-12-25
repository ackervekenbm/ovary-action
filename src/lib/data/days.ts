// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

// Changes to one day's entry, made on the document inside `edit`. Nothing here stores anything.
import type { DayEntry, Doc } from '../cycle/types.ts'

export function updateDay(doc: Doc, date: string, patch: Partial<DayEntry>): void {
  const entry = Object.fromEntries(
    Object.entries({ ...doc.days[date], ...patch }).filter(
      ([, v]) => !(v === undefined || (Array.isArray(v) && !v.length) || (typeof v === 'string' && !v.trim())),
    ),
  )
  if (Object.keys(entry).length) doc.days[date] = entry
  else delete doc.days[date]
}
