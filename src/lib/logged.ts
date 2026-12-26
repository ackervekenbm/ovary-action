// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

// What was written on a day, as label and value; a flag is a label alone.
import type { DayEntry } from './cycle/types.ts'
import { m } from './i18n/index.svelte.ts'

export function loggedRows(entry: DayEntry | undefined, showSex: boolean): [string, string?][] {
  if (!entry) return []
  const { log } = m
  const rows: [string, string?][] = []
  if (entry.flow) rows.push([log.flowTitle, log.flow[entry.flow]])
  if (entry.moods) rows.push([log.moodTitle, entry.moods.map((v) => log.moods[v]).join(', ')])
  if (entry.energy) rows.push([log.energyTitle, log.energy[entry.energy]])
  if (entry.symptoms) rows.push([log.symptomsTitle, entry.symptoms.map((v) => log.symptoms[v]).join(', ')])
  if (entry.painStoppedMe) rows.push([log.painStoppedMe])
  if (entry.unprotectedSex) rows.push([log.sex, showSex ? undefined : m.day.sexNotOnCalendar])
  if (entry.emergencyPill) rows.push([log.emergencyPill])
  if (entry.note) rows.push([log.notes, entry.note])
  return rows
}
