// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

import { describe, expect, it } from 'vitest'
import { analyse } from './cycle/analyse.ts'
import { addDays, monthsBefore } from './cycle/dates.ts'
import { demo, demoOpen, docOf, fromLengths, period } from './cycle/fixtures.ts'
import type { Doc } from './cycle/types.ts'
import { demoDoc } from './data/demo.ts'
import { rangeProblem, summary } from './summary.ts'

const off = { notes: false, sex: false }
const sixMonths = (doc: Doc, today = '2026-12-10', opts = off) => summary(doc, monthsBefore(today, 6), today, opts, today)

describe('summary', () => {
  it('has six rows for the demo over 6 months, the lengths 28 to 30 and the running day', () => {
    const s = sixMonths(demoDoc())
    expect(s.rows.map((r) => [r.start, r.bleeding, r.length, r.day])).toEqual([
      ['2026-07-06', 5, 28, undefined],
      ['2026-08-03', 5, 30, undefined],
      ['2026-09-02', 6, 28, undefined],
      ['2026-09-30', 5, 28, undefined],
      ['2026-10-28', 5, 30, undefined],
      ['2026-11-27', 5, undefined, 14],
    ])
    expect(s).toMatchObject({ counted: 5, shortest: 28, median: 28, longest: 30, regularity: 'regular', provisional: true })
    expect(s.lastPeriod).toBe('2026-11-27')
    expect(s.rows[3]!.flow).toBe('heavy')
    expect(s.rows[0]!.flow).toBeUndefined()
  })

  it('agrees with Insights when the same cycles are counted', () => {
    for (const lengths of [[28, 30, 28], [28, 45, 28, 30, 22], [40, 41, 40]]) {
      const doc = docOf(fromLengths(lengths, '2026-07-01'))
      const a = analyse(doc, '2026-12-10')
      const s = sixMonths(doc)
      expect([s.counted, s.shortest, s.median, s.longest, s.regularity, s.provisional]).toEqual([
        a.lengths.length,
        a.shortest,
        a.median,
        a.longest,
        a.regularity,
        a.provisional,
      ])
    }
  })

  it('gives a cycle cut off by the end date no length, and leaves it out of the figures', () => {
    const s = summary(demo(), '2026-06-10', '2026-09-28', off, '2026-12-10')
    // 2 September to 29 September ends a day after the end date.
    expect(s.rows.map((r) => [r.start, r.length, r.day])).toEqual([
      ['2026-07-06', 28, undefined],
      ['2026-08-03', 30, undefined],
      ['2026-09-02', undefined, undefined],
    ])
    expect(s).toMatchObject({ counted: 2, shortest: 28, longest: 30, regularity: 'tooFew' })
    // Ending on the day before the next start, the cycle is whole.
    expect(summary(demo(), '2026-06-10', '2026-09-29', off, '2026-12-10').rows.at(-1)!.length).toBe(28)
    // The running cycle too has no day beyond the end date.
    expect(summary(demo(), '2026-06-10', '2026-12-01', off, '2026-12-10').rows.at(-1)!.day).toBeUndefined()
  })

  it('lists only periods that start within the dates', () => {
    const s = summary(demo(), '2026-07-07', '2026-12-10', off, '2026-12-10')
    expect(s.rows[0]!.start).toBe('2026-08-03')
    expect(s.counted).toBe(4)
    expect(summary(demo(), '2026-12-01', '2026-12-10', off, '2026-12-10')).toMatchObject({
      rows: [],
      counted: 0,
      lastPeriod: '2026-11-27',
    })
  })

  it.each([
    ['a doubtful start', docOf([...fromLengths([28, 28, 28], '2026-07-01'), period('2026-10-01')])],
    ['an unanswered gap', docOf(fromLengths([28, 28, 60, 28], '2026-05-01'))],
    ['an emergency pill', docOf(demo().periods, { days: { '2026-08-10': { emergencyPill: true } } })],
    ['a pause', docOf(demo().periods, { pauses: [{ from: '2026-08-10', to: '2026-08-12', reason: 'none' }] })],
  ])('shows a cycle with %s as not counted and keeps it out of the figures', (_, doc) => {
    const s = sixMonths(doc)
    const out = s.rows.filter((r) => r.length !== undefined && !r.counted)
    expect(out.length).toBeGreaterThan(0)
    const counted = s.rows.filter((r) => r.counted).map((r) => r.length!)
    expect([s.counted, s.shortest, s.longest]).toEqual([counted.length, Math.min(...counted), Math.max(...counted)])
  })

  it('counts only logged days of a period with no end', () => {
    expect(sixMonths(demoOpen(), '2026-11-29').rows.at(-1)).toMatchObject({ bleeding: 1, period: 'ongoing', day: 3 })
    const going = demoOpen()
    going.periods[5]!.runningOn = '2026-11-28'
    expect(sixMonths(going, '2026-11-29').rows.at(-1)).toMatchObject({ bleeding: 2, period: 'ongoing' })
    // Long past its usual length and never ended.
    expect(sixMonths(demoOpen()).rows.at(-1)).toMatchObject({ bleeding: 1, period: 'noEnd' })
    expect(sixMonths(demo()).rows.at(-1)).toMatchObject({ bleeding: 5, period: 'ended' })
  })

  it('lists bleeding outside periods, bleeding after sex, symptoms and pain', () => {
    const doc = demoDoc()
    doc.days['2026-12-03'] = { flow: 'light', symptoms: ['bleedingAfterSex'] }
    doc.days['2026-12-04'] = { flow: 'none' }
    const s = sixMonths(doc)
    expect(s.between).toEqual([
      { date: '2026-10-18', flow: 'spotting' },
      { date: '2026-12-03', flow: 'light' },
    ])
    expect(s.afterSex).toEqual(['2026-12-03'])
    expect(s.symptoms.map((x) => [x.symptom, x.days])).toContainEqual(['cramps', 6])
    expect(s.symptoms.map((x) => [x.symptom, x.days])).toContainEqual(['spots', 1])
    expect(s.symptoms.map((x) => x.symptom)).not.toContain('bleedingAfterSex')
    expect(s.painStopped).toEqual(['2026-10-01'])
  })

  it('gives notes and sex only with their option, and the emergency pill always', () => {
    const doc = demoDoc()
    doc.days['2026-11-11'] = { emergencyPill: true }
    doc.days['2026-11-12'] = { note: 'two\nlines' }
    const plain = sixMonths(doc)
    expect([plain.notes, plain.sex]).toEqual([undefined, undefined])
    expect(JSON.stringify(plain)).not.toMatch(/bike|two|2026-11-10/)
    expect(plain.pills).toEqual(['2026-11-11'])
    const full = sixMonths(doc, '2026-12-10', { notes: true, sex: true })
    expect(full.sex).toEqual(['2026-11-10'])
    expect(full.notes).toContainEqual({ date: '2026-11-12', text: 'two\nlines' })
  })

  it('keeps every dated fact inside the chosen dates', () => {
    const doc = demoDoc()
    doc.days['2026-10-20'] = { emergencyPill: true, symptoms: ['bleedingAfterSex'], painStoppedMe: true }
    doc.pauses = [{ from: '2026-01-01', to: '2026-02-01', reason: 'none' }]
    const s = summary(doc, '2026-11-01', '2026-12-10', { notes: true, sex: true }, '2026-12-10')
    expect([s.pills, s.afterSex, s.painStopped, s.between, s.pauses]).toEqual([[], [], [], [], []])
    expect(s.notes!.every((n) => n.date >= '2026-11-01')).toBe(true)
    expect(s.symptoms.map((x) => [x.symptom, x.days])).toContainEqual(['cramps', 2])
  })

  it('shows pauses that touch the dates, birth control and age when known', () => {
    const doc = docOf(
      demo().periods,
      { pauses: [{ from: '2026-01-01', to: '2026-07-01', reason: 'hormonal' }, { from: '2026-12-01', reason: 'none' }] },
      { birthYear: 1996, birthControl: 'condoms' },
    )
    const s = sixMonths(doc)
    expect(s).toMatchObject({ birthYear: 1996, age: 30, birthControl: 'condoms' })
    expect(s.pauses).toEqual(doc.pauses)
    expect(sixMonths(demo())).toMatchObject({ birthYear: undefined, age: undefined, birthControl: undefined })
  })

  it('leaves out patterns about fertile days when they are turned off', () => {
    const doc = demo()
    // Days 13 to 15 of three finished cycles.
    for (const start of ['2026-07-06', '2026-08-03', '2026-09-02'])
      doc.days[addDays(start, 13)] = { symptoms: ['headache'] }
    expect(sixMonths(doc).patterns.map((p) => p.when)).toContain('fertile')
    doc.settings.showFertile = false
    expect(sixMonths(doc).patterns.map((p) => p.when)).not.toContain('fertile')
  })

  it('contains nothing predicted and no date after today', () => {
    const today = '2026-12-10'
    const s = sixMonths(demoDoc(), today, { notes: true, sex: true })
    for (const date of JSON.stringify(s).match(/\d{4}-\d{2}-\d{2}/g)!) expect(date <= today, date).toBe(true)
    expect(Object.keys(s)).not.toEqual(expect.arrayContaining(['next']))
    expect(JSON.stringify(s)).not.toMatch(/next|expected|2026-12-2/)
  })
})

describe('rangeProblem', () => {
  it.each([
    ['2026-06-01', '2026-12-10', null],
    ['2026-12-10', '2026-12-10', null],
    ['', '2026-12-10', 'missing'],
    ['2026-06-01', '', 'missing'],
    ['2026-06-01', '2026-12-11', 'future'],
    ['2026-12-05', '2026-12-01', 'order'],
  ])('%s to %s is %s', (from, to, problem) => expect(rangeProblem(from, to, '2026-12-10')).toBe(problem))
})
