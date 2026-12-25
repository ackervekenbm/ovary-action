// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

// Reading past dates from a file, and writing everything out for a spreadsheet.
import { analyse } from '../cycle/analyse.ts'
import { addDays, isDate, today as localToday } from '../cycle/dates.ts'
import { emptyDoc, type Doc, type Period } from '../cycle/types.ts'
import { addPeriod, removePeriod } from './periods.ts'

export const MAX_BYTES = 1_000_000
export const MAX_LINES = 2000

export type Order = 'dmy' | 'mdy'
export type Reason = 'date' | 'order' | 'future' | 'overlap' | 'duplicate'
export type Parsed = {
  periods: Period[]
  problems: { line: number; reason: Reason }[]
  ambiguous?: true // she has to say which order; nothing is read until then
  unreadable?: true
}

const startNames = ['start', 'start date', 'period start', 'first day', 'from', 'początek', 'data początku', 'od', 'pierwszy dzień']
const endNames = ['end', 'end date', 'period end', 'last day', 'to', 'koniec', 'data końca', 'do', 'ostatni dzień']
export const headerNames = { start: startNames, end: endNames }

// One line into cells. Quoted cells may hold the delimiter and doubled quotes.
function cells(line: string, delimiter: string): string[] {
  const out = ['']
  let quoted = false
  for (let i = 0; i < line.length; i++) {
    const c = line[i]!
    if (quoted) {
      if (c !== '"') out[out.length - 1] += c
      else if (line[i + 1] === '"') out[out.length - 1] += line[++i]
      else quoted = false
    } else if (c === '"' && !out.at(-1)) quoted = true
    else if (c === delimiter) out.push('')
    else out[out.length - 1] += c
  }
  return out.map((cell) => cell.trim())
}

// Records, each with the line it starts on. A quoted cell, such as a note, may run over several lines.
function records(text: string): { line: number; text: string }[] {
  const out: { line: number; text: string }[] = []
  let open = false
  text.split(/\r\n|\r|\n/).forEach((part, i) => {
    if (open) out.at(-1)!.text += `\n${part}`
    else out.push({ line: i + 1, text: part })
    if ((part.match(/"/g)?.length ?? 0) % 2) open = !open
  })
  return out.filter((r) => r.text.trim())
}

const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/
const other = /^(\d{1,2})([./])(\d{1,2})\2(\d{4})$/
const pad = (s: string) => s.padStart(2, '0')

// With slashes either part may be the month. Dots are only ever day first.
const isAmbiguous = (cell: string) => {
  const [, a, separator, b] = other.exec(cell) ?? []
  return separator === '/' && +a! <= 12 && +b! <= 12 && +a! !== +b!
}

function toDate(cell: string, order?: Order): string | null {
  let parts = iso.exec(cell)?.slice(1)
  const found = other.exec(cell)
  if (found) {
    const [, a, separator, b, year] = found as unknown as string[]
    // Once she has chosen, a date that only reads the other way is a problem, not a guess.
    const monthFirst = separator === '/' && (order ? order === 'mdy' : +b! > 12)
    parts = monthFirst ? [year!, a!, b!] : [year!, b!, a!]
  }
  if (!parts) return null
  const date = `${parts[0]}-${pad(parts[1]!)}-${pad(parts[2]!)}`
  return isDate(date) && date >= '1900' ? date : null
}

// Nothing of hers is changed here. A line that touches a period she has, or an earlier line, is a problem.
export function parseCsv(text: string, today = localToday(), doc: Doc = emptyDoc(), order?: Order): Parsed {
  const none = { periods: [], problems: [] }
  const rows = records(text.replace(/^\uFEFF/, ''))
  if (text.includes('\0') || rows.length > MAX_LINES) return { ...none, unreadable: true }
  const first = rows[0]?.text ?? ''
  const delimiter = [';', '\t'].find((d) => first.includes(d)) ?? (first.includes(',') || !/[;\t]/.test(text) ? ',' : ';')
  let table = rows.map((r) => ({ line: r.line, cells: cells(r.text, delimiter) }))

  let [start, end] = [0, 1]
  const header = table[0]?.cells.map((c) => c.toLowerCase().replace(/[\s_-]+/g, ' ')) ?? []
  const named = header.findIndex((c) => startNames.includes(c))
  if (named >= 0) {
    start = named
    end = header.findIndex((c) => endNames.includes(c))
  }
  // A first line without a digit is a header. One with digits is data, even if it cannot be read.
  if (named >= 0 || (header.length && !header.some((c) => /\d/.test(c)))) table = table.slice(1)
  // Our own export: its day rows are not periods.
  const type = header.indexOf('type')
  if (type >= 0 && header.includes('date')) table = table.filter((r) => r.cells[type] === 'period')

  const read = table.map((r) => ({ line: r.line, start: r.cells[start] ?? '', end: r.cells[end] ?? '' }))
  if (!order && read.some((r) => isAmbiguous(r.start) || isAmbiguous(r.end))) return { ...none, ambiguous: true }

  // The days each of her periods covers; an open one as long as the calendar shows it.
  const covered = analyse(doc, today).cycles.map((c) => ({ start: c.start, end: addDays(c.start, c.periodDays - 1) }))
  const taken = new Set(doc.periods.map((p) => p.start))
  const periods: Period[] = []
  const problems: Parsed['problems'] = []
  for (const row of read) {
    const from = toDate(row.start, order)
    const to = row.end ? toDate(row.end, order) : undefined
    const reason: Reason | null =
      !from || to === null
        ? 'date'
        : to && to < from
          ? 'order'
          : from > today || (to && to > today)
            ? 'future'
            : taken.has(from)
              ? 'duplicate'
              : covered.some((c) => from <= c.end && (to ?? from) >= c.start)
                ? 'overlap'
                : null
    if (reason) problems.push({ line: row.line, reason })
    else {
      taken.add(from!)
      covered.push({ start: from!, end: to ?? from! })
      periods.push(to ? { start: from!, end: to } : { start: from! })
    }
  }
  return { periods: periods.sort((a, b) => a.start.localeCompare(b.start)), problems }
}

export function importPeriods(doc: Doc, periods: Period[], today = localToday()): void {
  for (const p of periods) addPeriod(doc, p, today)
}

// Takes out what was imported, and gives the others back what she had answered about them.
export function undoImport(doc: Doc, added: Period[], before: Period[]): void {
  for (const p of added) removePeriod(doc, p.start)
  doc.periods = doc.periods.map((p) => before.find((old) => old.start === p.start && old.end === p.end) ?? p)
}

const columns = ['type', 'date', 'start', 'end', 'flow', 'moods', 'energy', 'symptoms', 'painStoppedMe', 'unprotectedSex', 'emergencyPill', 'note']

function cell(value: unknown): string {
  if (value === undefined) return ''
  let text = value === true ? 'yes' : Array.isArray(value) ? value.join('; ') : String(value)
  // A spreadsheet would run it as a formula.
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`
  return /[",;\t\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text
}

// One row per period and per day. The BOM makes spreadsheets read Polish letters. Pauses and settings are
// only in the JSON.
export function toCsv(doc: Doc): string {
  const rows: Record<string, unknown>[] = [
    ...doc.periods.map((p) => ({ type: 'period', start: p.start, end: p.end })),
    ...Object.keys(doc.days)
      .sort()
      .map((date) => ({ type: 'day', date, ...doc.days[date] })),
  ]
  const lines = [columns, ...rows.map((row) => columns.map((c) => cell(row[c])))]
  return `\uFEFF${lines.map((l) => l.join(',')).join('\r\n')}\r\n`
}
