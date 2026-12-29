// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

// Reading past dates from a file, and writing everything out for a spreadsheet.
import { analyse } from '../cycle/analyse.ts'
import { addDays, daysBetween, isDate, today as localToday, tooOld } from '../cycle/dates.ts'
import { emptyDoc, type Doc, type Period } from '../cycle/types.ts'
import { addPeriod, removePeriod } from './periods.ts'

// Ten years of daily entries with long notes, as the app's own export writes them, stay well within these.
export const MAX_BYTES = 5_000_000
// Lines that could be periods; the day rows of the app's export do not count.
export const MAX_LINES = 2000
const MAX_RAW_LINES = 100_000
// Longer is more likely a mistyped date than a period, so it has to be confirmed, and past the second
// length it cannot be.
const LONGEST = 14
const LONGEST_CONFIRMED = 90

const length = (p: Period) => daysBetween(p.start, p.end!) + 1
export const mayConfirm = (p: Period): boolean => length(p) <= LONGEST_CONFIRMED
// For the forms. Counted from the last day it was said to be still going, unless it now starts later.
export const mayEnd = ({ start, runningOn = start }: Period, end: string): boolean =>
  mayConfirm({ start: runningOn > start ? runningOn : start, end })

export type Order = 'dmy' | 'mdy'
export type Reason = 'date' | 'order' | 'future' | 'long' | 'overlap' | 'duplicate' | 'quote'
export type Parsed = {
  periods: Period[]
  problems: { line: number; reason: Reason; period?: Period }[] // `period`: the dates of a 'long' one
  ambiguous?: true // the user has to say which order; nothing is read until then
  unreadable?: true
  tooMany?: true
  daysLeftOut?: number // day rows of the app's own export, which are not periods
}

const startNames = ['start', 'start date', 'period start', 'first day', 'from', 'początek', 'data początku', 'od', 'pierwszy dzień']
const endNames = ['end', 'end date', 'period end', 'last day', 'to', 'koniec', 'data końca', 'do', 'ostatni dzień']
export const headerNames = { start: startNames, end: endNames }

// Is a quoted cell still open at the end of this line? Null if the quotes make no sense. A quote opens
// only at the start of a cell, and closes only at its end.
function quoted(line: string, delimiter: string, open: boolean): boolean | null {
  let start = true
  for (let i = 0; i < line.length; i++) {
    const c = line[i]!
    if (open) {
      if (c !== '"') continue
      if (line[i + 1] === '"') i++
      else {
        const rest = line.slice(i + 1).trimStart()
        if (rest && !line.slice(i + 1).startsWith(delimiter) && !rest.startsWith(delimiter)) return null
        open = false
      }
      start = false
    } else if (c === delimiter) start = true
    else if (c === '"' && start) open = true
    else if (c.trim()) start = false
  }
  return open
}

// One record into cells, by the same rule.
function cells(text: string, delimiter: string): string[] {
  const out = ['']
  let open = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]!
    if (open) {
      if (c !== '"') out[out.length - 1] += c
      else if (text[i + 1] === '"') out[out.length - 1] += text[++i]
      else open = false
    } else if (c === '"' && !out.at(-1)!.trim()) open = true
    else if (c === delimiter) out.push('')
    else out[out.length - 1] += c
  }
  return out.map((cell) => cell.trim())
}

const looksLikeRow = /^\s*"?\d{1,4}[-./]\d{1,2}[-./]\d{1,4}"?\s*([,;\t]|$)/

// Records, each with the line it starts on. A quoted cell, such as a note, may run over several lines.
// A quote that does not close properly spoils its own line only. Outside the app's export, a line that looks like
// a row of dates is never taken for the middle of a note.
function records(lines: string[], delimiter: string, own: boolean) {
  const out: { line: number; text: string; bad?: true }[] = []
  for (let i = 0; i < lines.length; i++) {
    let open = quoted(lines[i]!, delimiter, false)
    let j = i
    while (open && j + 1 < lines.length) {
      j++
      open = !own && looksLikeRow.test(lines[j]!) ? null : quoted(lines[j]!, delimiter, true)
    }
    if (open === false) {
      const text = lines.slice(i, j + 1).join('\n')
      if (text.trim()) out.push({ line: i + 1, text })
      i = j
    } else out.push({ line: i + 1, text: lines[i]!, bad: true })
  }
  return out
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
    // Once an order is chosen, a date that only reads the other way is a problem, not a guess.
    const monthFirst = separator === '/' && (order ? order === 'mdy' : +b! > 12)
    parts = monthFirst ? [year!, a!, b!] : [year!, b!, a!]
  }
  if (!parts) return null
  const date = `${parts[0]}-${pad(parts[1]!)}-${pad(parts[2]!)}`
  return isDate(date) && !tooOld(date) ? date : null
}

// No stored entry is changed here. A line that touches an existing period, or an earlier line, is a problem.
// Every line with something on it is a period, a problem, the header or a counted day row.
// `confirmed`: lines whose long period is confirmed as right.
export function parseCsv(
  text: string,
  today = localToday(),
  doc: Doc = emptyDoc(),
  order?: Order,
  confirmed: readonly number[] = [],
): Parsed {
  const none = { periods: [], problems: [] }
  if (text.includes('\0')) return { ...none, unreadable: true }
  const lines = text.replace(/^\uFEFF/, '').split(/\r\n|\r|\n/)
  if (lines.length > MAX_RAW_LINES) return { ...none, tooMany: true }
  // Spreadsheets may name the separator on a line of its own.
  const first = lines.findIndex((l) => l.trim())
  const named = /^sep=(.)$/i.exec(lines[first] ?? '')?.[1]
  if (named) lines[first] = ''
  const top = lines.find((l) => l.trim()) ?? ''
  const delimiter =
    named ??
    [';', '\t'].find((d) => top.includes(d)) ??
    (top.includes(',') || !/[;\t]/.test(text) ? ',' : ';')

  const lower = (row: string[]) => row.map((c) => c.toLowerCase().replace(/[\s_-]+/g, ' '))
  const header = lower(cells(top, delimiter))
  const own = header.includes('type') && header.includes('date')
  let table = records(lines, delimiter, own)
    .map((r) => ({ ...r, cells: cells(r.text, delimiter) }))
    .filter((r) => r.bad || r.cells.some(Boolean))

  let [start, end] = [0, 1]
  const at = header.findIndex((c) => startNames.includes(c))
  if (at >= 0) {
    start = at
    end = header.findIndex((c) => endNames.includes(c))
  }
  // A first line without a digit is a header. One with digits is data, even if it cannot be read.
  if (!table[0]?.bad && (at >= 0 || (table.length && !header.some((c) => /\d/.test(c))))) table = table.slice(1)
  // Our own export: its day rows are not periods.
  const type = header.indexOf('type')
  const days = own ? table.filter((r) => !r.bad && r.cells[type] === 'day').length : 0
  if (days) table = table.filter((r) => r.bad || r.cells[type] !== 'day')
  if (table.length > MAX_LINES) return { ...none, tooMany: true }

  const read = table.map((r) => ({ line: r.line, bad: r.bad, start: r.cells[start] ?? '', end: r.cells[end] ?? '' }))
  if (!order && read.some((r) => isAmbiguous(r.start) || isAmbiguous(r.end))) return { ...none, ambiguous: true }

  // The days each existing period covers; an open one as long as the calendar shows it.
  const covered = analyse(doc, today).cycles.map((c) => ({ start: c.start, end: addDays(c.start, c.periodDays - 1) }))
  const taken = new Set(doc.periods.map((p) => p.start))
  const periods: Period[] = []
  const problems: Parsed['problems'] = []
  for (const row of read) {
    const from = toDate(row.start, order)
    const to = row.end ? toDate(row.end, order) : undefined
    const reason: Reason | null = row.bad
      ? 'quote'
      : !from || to === null
        ? 'date'
        : to && to < from
          ? 'order'
          : from > today || (to && to > today)
            ? 'future'
            : to &&
                daysBetween(from, to) >= LONGEST &&
                !(confirmed.includes(row.line) && mayConfirm({ start: from, end: to }))
              ? 'long'
              : taken.has(from)
              ? 'duplicate'
              : covered.some((c) => from <= c.end && (to ?? from) >= c.start)
                ? 'overlap'
                : null
    if (reason)
      problems.push({ line: row.line, reason, ...(reason === 'long' && { period: { start: from!, end: to! } }) })
    else {
      taken.add(from!)
      covered.push({ start: from!, end: to ?? from! })
      periods.push(to ? { start: from!, end: to } : { start: from! })
    }
  }
  periods.sort((a, b) => a.start.localeCompare(b.start))
  return { periods, problems, ...(days && { daysLeftOut: days }) }
}

export function importPeriods(doc: Doc, periods: Period[], today = localToday()): void {
  for (const p of periods) addPeriod(doc, p, today)
}

// Takes out what was imported, and gives the others back the answers given about them.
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
// only in the JSON. A Polish spreadsheet expects semicolons.
export function toCsv(doc: Doc, delimiter: ',' | ';' = ','): string {
  const rows: Record<string, unknown>[] = [
    ...doc.periods.map((p) => ({ type: 'period', start: p.start, end: p.end })),
    ...Object.keys(doc.days)
      .sort()
      .map((date) => ({ type: 'day', date, ...doc.days[date] })),
  ]
  const lines = [columns, ...rows.map((row) => columns.map((c) => cell(row[c])))]
  return `\uFEFF${lines.map((l) => l.join(delimiter)).join('\r\n')}\r\n`
}
