// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

import { describe, expect, it } from 'vitest'
import { emptyDoc, type Doc, type Period } from '../cycle/types.ts'
import { importPeriods, MAX_LINES, parseCsv, toCsv, undoImport } from './csv.ts'

const today = '2026-12-10'
const parse = (text: string, periods: Period[] = [], order?: 'dmy' | 'mdy') =>
  parseCsv(text, today, { ...emptyDoc(), periods }, order)

describe('parseCsv', () => {
  it('reads ISO dates with an optional end, oldest first', () => {
    expect(parse('2026-09-30,2026-10-04\n2026-09-02\n').periods).toEqual([
      { start: '2026-09-02' },
      { start: '2026-09-30', end: '2026-10-04' },
    ])
  })

  it.each([
    ['a BOM, CRLF and a header', '\uFEFFstart,end\r\n2026-09-02,2026-09-07\r\n'],
    ['semicolons', 'start;end\n2026-09-02;2026-09-07'],
    ['tabs', 'start\tend\n2026-09-02\t2026-09-07'],
    ['old Mac line ends', 'start,end\r2026-09-02,2026-09-07'],
    ['quotes', '"start","end"\n"2026-09-02","2026-09-07"'],
    ['Polish headers, columns swapped', 'Koniec;Początek\n07.09.2026;02.09.2026'],
    ['other columns around them', 'length,Start date,End date\n6,2026-09-02,2026-09-07'],
    ['an unknown header', 'a,b\n2026-09-02,2026-09-07'],
    ['dots, day first', '2.9.2026,7.9.2026'],
  ])('reads %s', (_, text) => {
    expect(parse(text)).toEqual({ periods: [{ start: '2026-09-02', end: '2026-09-07' }], problems: [] })
  })

  it('reads slashes the one way they can be read', () => {
    expect(parse('25/09/2026').periods).toEqual([{ start: '2026-09-25' }])
    expect(parse('09/25/2026').periods).toEqual([{ start: '2026-09-25' }])
    expect(parse('05/05/2026').periods).toEqual([{ start: '2026-05-05' }])
  })

  it('asks which order an ambiguous date means, and reads nothing until then', () => {
    const text = '02/09/2026\n25/10/2026'
    expect(parse(text)).toEqual({ periods: [], problems: [], ambiguous: true })
    expect(parse(text, [], 'dmy').periods).toEqual([{ start: '2026-09-02' }, { start: '2026-10-25' }])
    expect(parse(text, [], 'mdy')).toEqual({
      periods: [{ start: '2026-02-09' }],
      problems: [{ line: 2, reason: 'date' }],
    })
  })

  it('names the line and the reason of each problem', () => {
    const text = [
      'start,end',
      '2026-13-01',
      '',
      '2026-09-10,2026-09-08',
      '2026-12-11',
      '2026-12-01,2026-12-20',
      'soon',
      ',2026-09-01',
      '2026-06-01,2026-06-05',
      '2026-06-01',
      '2026-06-04,2026-06-09',
    ].join('\n')
    expect(parse(text).problems).toEqual([
      { line: 2, reason: 'date' },
      { line: 4, reason: 'order' },
      { line: 5, reason: 'future' },
      { line: 6, reason: 'future' },
      { line: 7, reason: 'date' },
      { line: 8, reason: 'date' },
      { line: 10, reason: 'duplicate' },
      { line: 11, reason: 'overlap' },
    ])
  })

  it('never takes a period that touches one she has', () => {
    const existing = [{ start: '2026-09-02', end: '2026-09-07' }, { start: '2026-10-01' }]
    expect(parse('2026-09-02\n2026-09-07,2026-09-09\n2026-09-30,2026-10-02\n2026-09-08', existing)).toEqual({
      periods: [{ start: '2026-09-08' }],
      problems: [
        { line: 1, reason: 'duplicate' },
        { line: 2, reason: 'overlap' },
        { line: 3, reason: 'overlap' },
      ],
    })
  })

  it('does not take a bad first line for a header', () => {
    expect(parse('2026-9-31\n2026-09-02').problems).toEqual([{ line: 1, reason: 'date' }])
  })

  it('refuses a file that is too long or not text', () => {
    expect(parse('2026-09-02\n'.repeat(MAX_LINES + 1))).toEqual({ periods: [], problems: [], unreadable: true })
    expect(parse('\u0000PK')).toEqual({ periods: [], problems: [], unreadable: true })
  })

  it('reads the periods back from its own export, without the days', () => {
    const doc: Doc = { ...emptyDoc(), periods: [{ start: '2026-09-02', end: '2026-09-07' }], days: { '2026-09-03': {} } }
    expect(parse(toCsv(doc))).toEqual({ periods: doc.periods, problems: [] })
  })
})

describe('toCsv', () => {
  it('writes a row per period and day, escaped, and defuses formulas', () => {
    const doc: Doc = {
      ...emptyDoc(),
      periods: [{ start: '2026-09-02' }],
      days: {
        '2026-09-03': { flow: 'heavy', moods: ['calm', 'low'], energy: 2, painStoppedMe: true, note: '=1+1' },
        '2026-09-04': { note: 'a, "b"\nc' },
        '2026-09-05': { note: '-x' },
        '2026-09-06': { note: '@x' },
        '2026-09-07': { note: '+x' },
      },
    }
    const csv = toCsv(doc)
    expect(csv.startsWith('\uFEFFtype,date,start,end,flow,moods,energy,symptoms,painStoppedMe,')).toBe(true)
    expect(csv).toContain('\r\nperiod,,2026-09-02,,,,,,,,,\r\n')
    expect(csv).toContain('\r\nday,2026-09-03,,,heavy,"calm; low",2,,yes,,,\'=1+1\r\n')
    expect(csv).toContain('"a, ""b""\nc"')
    for (const note of ["'-x", "'@x", "'+x"]) expect(csv).toContain(note)
  })
})

describe('importPeriods', () => {
  it('adds them all, and undo takes out only those, with her answers back', () => {
    const doc: Doc = { ...emptyDoc(), periods: [{ start: '2026-11-01', missedBefore: false }] }
    const before = structuredClone(doc.periods)
    const added = [{ start: '2026-09-02' }, { start: '2026-09-30' }]
    importPeriods(doc, added, today)
    expect(doc.periods.map((p) => p.start)).toEqual(['2026-09-02', '2026-09-30', '2026-11-01'])
    doc.periods.push({ start: '2026-12-01' })
    undoImport(doc, added, before)
    expect(doc.periods).toEqual([{ start: '2026-11-01', missedBefore: false }, { start: '2026-12-01' }])
  })
})
