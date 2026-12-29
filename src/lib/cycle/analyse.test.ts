// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

import { describe, expect, it } from 'vitest'
import { analyse, dayInfo, fertileWindow } from './analyse.ts'
import { addDays, daysBetween } from './dates.ts'
import { demo, demoOpen, demoStarts, docOf, fromLengths, period } from './fixtures.ts'
import { prompts } from './prompts.ts'
import type { Doc, PauseReason } from './types.ts'

const span = (from: string, to: string) => Array.from({ length: daysBetween(from, to) + 1 }, (_, i) => addDays(from, i))
// The day after the last period of fromLengths has ended.
const after = (doc: Doc) => addDays(doc.periods.at(-1)!.start, 6)
const of = (lengths: number[], settings = {}) => {
  const doc = docOf(fromLengths(lengths), {}, settings)
  return analyse(doc, after(doc))
}

describe('demo on 2026-12-09', () => {
  const a = analyse(demo(), '2026-12-09')
  const info = (d: string) => dayInfo(a, d)

  it('counts down and predicts three periods', () => {
    expect(a.state).toEqual({ kind: 'countdown', days: 16 })
    expect(a.next).toEqual([
      { from: '2026-12-23', likely: '2026-12-25', to: '2026-12-27' },
      { from: '2027-01-18', likely: '2027-01-22', to: '2027-01-26' },
      { from: '2027-02-13', likely: '2027-02-19', to: '2027-02-25' },
    ])
    expect(a).toMatchObject({ basis: 'history', lengths: [28, 30, 28, 28, 30], regularity: 'regular', provisional: true, unusual: null })
    expect(a).toMatchObject({ median: 28, shortest: 28, longest: 30, unreliable: false })
    expect(a.periodLength).toEqual({ usual: 5, shown: 5, min: 5, max: 6, prolonged: false })
    expect(fertileWindow(a)).toEqual({ from: '2026-11-29', to: '2026-12-17' })
  })

  it('lets a period day win over fertile but keeps the chance', () => {
    expect(info('2026-12-01')).toMatchObject({ cycleDay: 5, period: 'logged', fertile: null, chance: 'possible', phase: 'period' })
  })

  it.each([
    ['2026-12-02', 'possible', 'fertile'],
    ['2026-12-08', 'higher', 'fertile'],
    ['2026-12-12', 'higher', 'fertile'],
    ['2026-12-13', 'possible', 'fertile'],
    ['2026-12-17', 'possible', 'fertile'],
    ['2026-12-18', 'lower', 'luteal'],
    ['2026-12-20', 'lower', 'late'],
  ])('%s: chance %s, phase %s', (date, chance, phase) => {
    expect(info(date)).toMatchObject({ chance, phase, estimatedDay: false })
    expect(info(date).fertile).toBe(chance === 'lower' ? null : chance)
  })

  it('marks possible and expected period days ahead', () => {
    expect(info('2026-12-22').period).toBeNull()
    expect(info('2026-12-23').period).toBe('possible')
    for (const d of span('2026-12-25', '2026-12-29')) expect(info(d)).toMatchObject({ period: 'expected', fertile: null })
    expect(info('2026-12-30').period).toBe('possible')
    expect(info('2026-12-31')).toMatchObject({ cycleDay: 7, estimatedDay: true, period: 'possible', fertile: 'possible', chance: 'possible' })
    expect(info('2027-01-01').period).toBeNull()
  })

  it('stops after the third projected cycle', () => {
    expect(info('2027-03-18')).toMatchObject({ cycleDay: 28 })
    expect(info('2027-03-19')).toMatchObject({ chance: 'unknown', phase: null, fertile: null })
    expect(info('2027-03-19').cycleDay).toBeUndefined()
  })

  it('knows nothing before the first period', () => {
    expect(info('2026-07-05')).toEqual({ estimatedDay: false, period: null, fertile: null, chance: 'unknown', phase: null })
  })
})

describe('around the expected day', () => {
  it.each([
    ['2026-12-25', 29],
    ['2026-12-27', 31],
  ])('%s: any day now, cycle day %i', (date, cycleDay) => {
    const a = analyse(demo(), date)
    expect(a.state).toEqual({ kind: 'anyDay' })
    expect(dayInfo(a, date)).toMatchObject({ cycleDay, period: 'expected', phase: 'late' })
    // The expected band has moved to today.
    expect(dayInfo(a, addDays(date, 4)).period).toBe('expected')
    expect(dayInfo(a, addDays(date, 5)).period).not.toBe('expected')
  })

  it('is late after the range and projects nothing', () => {
    const a = analyse(demo(), '2026-12-30')
    expect(a.state).toEqual({ kind: 'late', days: 3 })
    expect(a.next).toEqual([])
    expect(dayInfo(a, '2026-12-30')).toMatchObject({ period: null, fertile: null, chance: 'unknown', phase: 'overdue' })
    expect(dayInfo(a, '2026-12-28').phase).toBe('overdue')
    expect(dayInfo(a, '2026-12-27').phase).not.toBe('overdue')
    expect(dayInfo(a, '2026-12-31')).toMatchObject({ period: null, chance: 'unknown', phase: null })
    expect(fertileWindow(a)).toBeNull()
  })

  it.each([
    ['2026-12-03', 'possible', 'possible', 'fertile'],
    ['2026-12-08', 'higher', 'higher', 'fertile'],
    ['2026-12-20', null, 'unknown', null],
    ['2026-12-30', null, 'unknown', 'overdue'],
  ])('late keeps the fertile marks already shown: %s', (date, fertile, chance, phase) => {
    expect(dayInfo(analyse(demo(), '2026-12-30'), date)).toMatchObject({ fertile, chance, phase })
  })
})

describe('a period without an end', () => {
  it('is running up to the usual length', () => {
    const a = analyse(demoOpen(), '2026-11-28')
    expect(a.state).toEqual({ kind: 'period', day: 2, daysToNext: 27 })
    for (const d of span('2026-11-27', '2026-11-28')) expect(dayInfo(a, d).period).toBe('logged')
    for (const d of span('2026-11-29', '2026-12-01')) expect(dayInfo(a, d).period).toBe('expected')
  })

  it('turns into expected days afterwards and asks for the end', () => {
    const doc = demoOpen()
    const a = analyse(doc, '2026-12-05')
    expect(a.state.kind).toBe('countdown')
    expect(dayInfo(a, '2026-11-27').period).toBe('logged')
    for (const d of span('2026-11-28', '2026-12-01')) expect(dayInfo(a, d).period).toBe('expected')
    expect(prompts(doc, a)).toEqual([{ kind: 'periodEnd', start: '2026-11-27' }])
  })

  it.each<[string, Partial<Doc>, string | undefined]>([
    ['it was said to be still going', {}, '2026-12-02'],
    ['bleeding is logged', { days: { '2026-12-02': { flow: 'medium' } } }, undefined],
  ])('keeps running while %s', (_, extra, runningOn) => {
    const doc = { ...demoOpen(), ...extra }
    doc.periods[5]!.runningOn = runningOn
    const a = analyse(doc, '2026-12-02')
    expect(a.state).toMatchObject({ kind: 'period', day: 6 })
    expect(a.cycles.at(-1)!.periodDays).toBe(6)
    for (const d of span('2026-11-27', '2026-12-02')) expect(dayInfo(a, d).period).toBe('logged')
    expect(prompts(doc, a)).toEqual([])

    // Later, the confirmed days stay logged and the app asks for the end.
    const later = analyse(doc, '2026-12-05')
    expect(later.state.kind).toBe('countdown')
    expect(dayInfo(later, '2026-12-02').period).toBe('logged')
    expect(prompts(doc, later)).toEqual([{ kind: 'periodEnd', start: '2026-11-27' }])
  })

  it.each<[string, Doc['days']]>([
    ['nothing logged', {}],
    ['only spotting', { '2026-12-02': { flow: 'spotting' } }],
    ['bleeding more than 13 days after the start', { '2026-12-11': { flow: 'heavy' } }],
  ])('asks for the end with %s', (_, days) => {
    const doc = { ...demoOpen(), days }
    const a = analyse(doc, '2026-12-12')
    expect(a.cycles.at(-1)!.periodDays).toBe(5)
    expect(prompts(doc, analyse(doc, '2026-12-02'))).toEqual([{ kind: 'periodEnd', start: '2026-11-27' }])
  })

  it('counts bleeding on the 14th day but not from the next period on', () => {
    const days = { '2026-12-10': { flow: 'light' as const } }
    expect(analyse({ ...demoOpen(), days }, '2026-12-10').state).toMatchObject({ kind: 'period', day: 14 })
    const doc = docOf([{ start: '2026-11-01' }, period('2026-11-09')], {
      days: { '2026-11-09': { flow: 'heavy' } },
    })
    expect(analyse(doc, '2026-12-09').cycles[0]!.periodDays).toBe(5)
  })
})

describe('too little history', () => {
  it('has nothing to say without periods', () => {
    const a = analyse(docOf([]), '2026-12-09')
    expect(a).toMatchObject({ state: { kind: 'empty' }, next: [], basis: 'none', regularity: 'tooFew' })
  })

  it('does not predict from one period', () => {
    const a = analyse(docOf([period('2026-11-27')]), '2026-12-09')
    expect(a).toMatchObject({ state: { kind: 'noPrediction' }, next: [], basis: 'none' })
    expect(dayInfo(a, '2026-12-20').cycleDay).toBeUndefined()
  })

  it('uses a typed-in length with 7 days either side and no fertile days', () => {
    const a = analyse(docOf([period('2026-11-27')], {}, { typicalCycle: 28 }), '2026-12-09')
    expect(a.basis).toBe('typed')
    expect(a.next[0]).toEqual({ from: '2026-12-18', likely: '2026-12-25', to: '2027-01-01' })
    expect(dayInfo(a, '2026-12-09')).toMatchObject({ fertile: null, chance: 'unknown', phase: null })
    expect(dayInfo(a, '2026-11-27').phase).toBe('period')
    expect(fertileWindow(a)).toBeNull()
  })

  it('shows a range but no fertile days with 2 cycles', () => {
    const a = of([28, 28])
    expect(a).toMatchObject({ regularity: 'tooFew', provisional: false, unusual: null })
    expect(a.next).toHaveLength(3)
    expect(dayInfo(a, addDays(a.today, 5))).toMatchObject({ fertile: null, chance: 'unknown', phase: null })
    // Finished cycles still show theirs: cycle day 14 of 28.
    expect(dayInfo(a, '2026-01-14')).toMatchObject({ fertile: 'higher', chance: 'higher' })
  })
})

describe('regularity', () => {
  it('shows possible but never higher when irregular', () => {
    const a = of([24, 35, 28])
    expect(a.regularity).toBe('irregular')
    const start = a.cycles.at(-1)!.start
    const day = (n: number) => dayInfo(a, addDays(start, n - 1))
    expect(day(13)).toMatchObject({ fertile: 'possible', chance: 'possible' })
    expect(day(27)).toMatchObject({ fertile: null, chance: 'unknown' })
    const ahead = span(a.today, addDays(a.today, 100)).map((d) => dayInfo(a, d))
    expect(ahead.some((i) => i.chance === 'higher' || i.chance === 'lower')).toBe(false)
    expect(ahead.some((i) => i.fertile === 'possible')).toBe(true)
  })

  // Born in 2026 minus the age. Both sides of 18, 25, 42 and 45, where the allowed spread or the label changes.
  it.each([
    [17, 7, 'unlabelled'],
    [18, 9, 'regular'],
    [25, 9, 'regular'],
    [26, 7, 'irregular'],
    [41, 7, 'irregular'],
    [42, 9, 'regular'],
    [45, 9, 'regular'],
    [46, 7, 'unlabelled'],
  ])('spread of 8 days at %i: limit %i, %s', (age, limit, regularity) => {
    expect(of([27, 35, 28], { birthYear: 2026 - age })).toMatchObject({ limit, regularity })
  })

  it('treats an unlabelled history as irregular for fertile days', () => {
    const a = of([28, 28, 28], { birthYear: 1975 })
    expect(a.provisional).toBe(false)
    expect(dayInfo(a, addDays(a.cycles.at(-1)!.start, 13))).toMatchObject({ fertile: 'possible', chance: 'possible' })
  })

  it.each([
    [[45, 45, 46], 'long'],
    [[20, 20, 21], 'short'],
  ])('%j is regular but %s', (lengths, unusual) => {
    expect(of(lengths)).toMatchObject({ regularity: 'regular', unusual })
  })

  it('is no longer "so far" from 6 cycles', () => {
    expect(of([28, 28, 28, 28, 28, 28]).provisional).toBe(false)
  })

  it('uses the last 6 months, or else the latest 6', () => {
    const doc = docOf(fromLengths([40, 40, 40, 40, 40, 40, 28, 28, 28], '2025-01-01'))
    expect(analyse(doc, after(doc)).lengths).toEqual([40, 40, 28, 28, 28])
    // Too few lately: the latest 6, but none that began over 12 months ago.
    expect(analyse(doc, '2026-05-01').lengths).toEqual([40, 40, 40, 28, 28, 28])
    expect(analyse(doc, '2026-07-01').lengths).toEqual([40, 28, 28, 28])
  })

  it('lets no cycle older than 12 months drive an estimate', () => {
    const doc = docOf([...fromLengths([28, 28, 28], '2023-01-01'), { start: '2026-11-20', end: '2026-11-24', missedBefore: true }])
    const a = analyse(doc, '2026-11-30')
    expect(a).toMatchObject({ lengths: [], next: [], state: { kind: 'noPrediction' } })
    expect(dayInfo(a, '2026-11-30')).toMatchObject({ chance: 'unknown', fertile: null })
    expect(a.periodLength.min).toBe(5)
  })

  it('takes the lower middle value of an even count', () => {
    expect(of([27, 28, 29, 30]).median).toBe(28)
  })

  it('notes a period over 7 days', () => {
    const a = analyse(docOf([period('2026-11-01', 8)]), '2026-12-09')
    expect(a.periodLength).toEqual({ usual: 8, shown: 8, min: 8, max: 8, prolonged: true })
  })
})

describe('pauses', () => {
  // Four periods, a pause, then three more.
  const paused = (reason: PauseReason) =>
    docOf([...fromLengths([28, 28, 28], '2026-01-01'), ...fromLengths([30, 30], '2026-07-01')], {
      pauses: [{ from: '2026-04-01', to: '2026-06-15', reason }],
    })

  it('restarts history after a pause', () => {
    const a = analyse(paused('hormonal'), '2026-09-05')
    expect(a).toMatchObject({ lengths: [30, 30], regularity: 'tooFew' })
    expect(a.cycles.map((c) => c.counted)).toEqual([false, false, false, false, true, true, false])
  })

  it('keeps the older cycles when no reason was given', () => {
    const a = analyse(paused('none'), '2026-09-05')
    expect(a.lengths).toEqual([28, 28, 28, 30, 30])
    expect(a.cycles[3]!.counted).toBe(false)
  })

  it('keeps fertile days on old cycles, but not on the one touching the pause', () => {
    const a = analyse(paused('hormonal'), '2026-09-05')
    expect(dayInfo(a, '2026-01-14').chance).toBe('higher')
    expect(dayInfo(a, '2026-03-30')).toMatchObject({ chance: 'unknown', fertile: null })
  })

  it('predicts nothing while open', () => {
    const doc = docOf(demoOpen().periods, { pauses: [{ from: '2026-11-28', reason: 'pregnancy' }] })
    const a = analyse(doc, '2026-12-30')
    expect(a.state).toEqual({ kind: 'paused', reason: 'pregnancy' })
    expect(a.next).toEqual([])
    expect(fertileWindow(a)).toBeNull()
    for (const d of span('2026-11-27', '2027-02-01')) {
      const i = dayInfo(a, d)
      expect(i.period === 'expected' || i.period === 'possible').toBe(false)
      expect(i.chance).toBe('unknown')
      if (d >= '2026-11-28') expect(i.phase).toBeNull()
    }
  })

  it('waits for the next logged period after it ended', () => {
    const doc = docOf(demo().periods, { pauses: [{ from: '2026-12-01', to: '2026-12-20', reason: 'none' }] })
    const a = analyse(doc, '2026-12-30')
    expect(a).toMatchObject({ state: { kind: 'noPrediction' }, next: [] })
    expect(dayInfo(a, '2026-12-30').phase).toBeNull()
  })

  it('ignores a pause that has not started', () => {
    const doc = docOf(demo().periods, { pauses: [{ from: '2027-01-01', reason: 'hormonal' }] })
    expect(analyse(doc, '2026-12-09').state.kind).toBe('countdown')
  })
})

describe('emergency pill', () => {
  const days = { '2026-12-05': { emergencyPill: true as const } }

  it('makes the running cycle unreliable', () => {
    const a = analyse(docOf(demo().periods, { days }), '2026-12-09')
    expect(a.unreliable).toBe(true)
    expect(dayInfo(a, '2026-12-09')).toMatchObject({ fertile: null, chance: 'unknown', phase: null })
    expect(fertileWindow(a)).toBeNull()
  })

  it('estimates nothing fertile until the next period is logged', () => {
    const doc = docOf(demo().periods, { days: { '2026-12-09': { emergencyPill: true } } })
    const a = analyse(doc, '2026-12-10')
    expect(a.next).toHaveLength(3)
    for (const d of ['2026-12-25', '2027-01-05'])
      expect(dayInfo(a, d)).toMatchObject({ chance: 'unknown', fertile: null })
    for (const d of span('2026-11-27', '2027-03-01')) expect(dayInfo(a, d).chance).toBe('unknown')
    expect(fertileWindow(a)).toBeNull()
  })

  it('never counts that cycle later', () => {
    const a = analyse(docOf([...demo().periods, period('2026-12-25')], { days }), '2027-01-02')
    expect(a.unreliable).toBe(false)
    expect(a.lengths).toEqual([28, 30, 28, 28, 30])
    expect(dayInfo(a, '2026-12-09').chance).toBe('unknown')
  })
})

describe('long gaps', () => {
  const gap = (missedBefore?: boolean) => {
    const periods = fromLengths([28, 28, 28, 56, 28])
    if (missedBefore !== undefined) periods[4]!.missedBefore = missedBefore
    return docOf(periods)
  }

  it('asks about it and does not count it until there is an answer', () => {
    const doc = gap()
    const a = analyse(doc, after(doc))
    expect(a.lengths).toEqual([28, 28, 28, 28])
    expect(prompts(doc, a)).toEqual([{ kind: 'missedEntry', start: doc.periods[4]!.start }])
    expect(dayInfo(a, addDays(doc.periods[3]!.start, 20)).chance).toBe('unknown')
  })

  it.each([
    [false, [28, 28, 28, 56, 28]],
    [true, [28, 28, 28, 28]],
  ])('missedBefore %s', (missedBefore, lengths) => {
    const doc = gap(missedBefore)
    const a = analyse(doc, after(doc))
    expect(a.lengths).toEqual(lengths)
    expect(prompts(doc, a)).toEqual([])
  })

  it('asks from 1.75 times the median', () => {
    expect(of([28, 28, 48]).lengths).toEqual([28, 28, 48])
    expect(of([28, 28, 49]).lengths).toEqual([28, 28])
  })
})

it('keeps a finished cycle the same when a new period is added', () => {
  const info = (a: ReturnType<typeof analyse>) => span(demoStarts[0]!, '2026-11-26').map((d) => dayInfo(a, d))
  const before = info(analyse(demo(), '2026-12-09'))
  const later = docOf([...demo().periods, period('2027-01-05')])
  expect(info(analyse(later, '2027-01-20'))).toEqual(before)
})

it.each(['2028-02-29', '2026-03-29', '2026-10-25'])('cycle days rise by exactly 1 across %s', (date) => {
  const a = analyse(docOf([period(addDays(date, -10))]), addDays(date, 10))
  const days = span(addDays(date, -2), addDays(date, 2)).map((d) => dayInfo(a, d).cycleDay)
  expect(days).toEqual([9, 10, 11, 12, 13])
})

describe('a start under 15 days after the previous one', () => {
  const history = ['2026-07-06', '2026-08-03', '2026-08-31', '2026-09-28', '2026-10-26']
  const at = (starts: string[], closeOk?: true) =>
    docOf(starts.map((s, i) => (i && closeOk ? { ...period(s), closeOk } : period(s))))

  it('says nothing about the cycles on both sides of it', () => {
    const a = analyse(at([...history, '2026-11-08', '2026-11-23']), '2026-12-01')
    expect(a.lengths).toEqual([28, 28, 28, 28])
    for (const d of span('2026-10-26', '2026-11-22')) expect(dayInfo(a, d).chance).toBe('unknown')
  })

  it('gives no prediction from a doubtful start without other history', () => {
    const doc = docOf([period('2026-12-01'), period('2026-12-05')], {}, { typicalCycle: 28 })
    expect(analyse(doc, '2026-12-12')).toMatchObject({ state: { kind: 'noPrediction' }, next: [], basis: 'none' })
  })

  it('keeps the earlier history and predicts a range without fertile days', () => {
    const a = analyse(at([...history, '2026-10-30']), '2026-11-02')
    expect(a).toMatchObject({ lengths: [28, 28, 28, 28], regularity: 'regular' })
    expect(a.next[0]!.likely).toBe('2026-11-27')
    expect(dayInfo(a, '2026-11-10')).toMatchObject({ chance: 'unknown', fertile: null })
    expect(fertileWindow(a)).toBeNull()
  })

  it('counts them once both are said to be right', () => {
    const starts = ['2026-10-01', '2026-10-15', '2026-10-29', '2026-11-12', '2026-11-26']
    const unanswered = analyse(at(starts), '2026-12-01')
    expect(unanswered).toMatchObject({ lengths: [], regularity: 'tooFew' })
    expect(dayInfo(unanswered, '2026-10-20').chance).toBe('unknown')
    const doc = at(starts, true)
    const a = analyse(doc, '2026-12-01')
    expect(a.lengths).toEqual([14, 14, 14, 14])
    expect(dayInfo(a, '2026-10-20').chance).not.toBe('unknown')
    expect(prompts(doc, a)).toEqual([])
  })
})

describe('untidy input', () => {
  it('caps an end after today', () => {
    const a = analyse(docOf([{ start: '2026-12-08', end: '2026-12-20' }]), '2026-12-09')
    expect(a.cycles[0]).toMatchObject({ periodDays: 2, loggedDays: 2 })
    expect(a.periodLength.max).toBe(2)
    expect(dayInfo(a, '2026-12-10').period).toBeNull()
  })

  it('sorts periods and keeps one per start', () => {
    const doc = demo()
    const messy = docOf([...doc.periods.toReversed(), { start: '2026-09-02' }])
    expect(analyse(messy, '2026-12-09')).toEqual(analyse(doc, '2026-12-09'))
  })

  it('treats a period starting on the last paused day as part of the pause', () => {
    const doc = docOf(demo().periods, { pauses: [{ from: '2026-11-01', to: '2026-11-27', reason: 'hormonal' }] })
    const a = analyse(doc, '2026-12-09')
    expect(a).toMatchObject({ state: { kind: 'noPrediction' }, lengths: [] })
  })
})

it('keeps later projected starts a cycle after one that moved to today', () => {
  const doc = docOf(fromLengths([28, 28, 35]))
  const today = addDays(doc.periods.at(-1)!.start, 35)
  const a = analyse(doc, today)
  expect(a.state).toEqual({ kind: 'anyDay' })
  expect(a.next[1]!.likely).toBe(addDays(today, 28))
  expect(a.next[2]!.likely).toBe(addDays(today, 56))
  expect(dayInfo(a, addDays(today, 27)).period).not.toBe('expected')
  expect(dayInfo(a, addDays(today, 28)).period).toBe('expected')
})

it('marks no possible period days in the past', () => {
  const a = analyse(demo(), '2026-12-27')
  for (const d of ['2026-12-23', '2026-12-24']) expect(dayInfo(a, d).period).toBeNull()
})

it('leaves cycles beside a doubtful start out of the gap median', () => {
  const doc = docOf(['2026-10-01', '2026-10-14', '2026-10-29', '2026-11-26'].map((s) => period(s)))
  const a = analyse(doc, '2026-12-09')
  expect(prompts(doc, a).map((p) => p.kind)).not.toContain('missedEntry')
})

describe('what the calendar page says beside the circle', () => {
  it('gives the date a late period was expected by', () => {
    expect(analyse(demo(), '2026-12-30').expectedBy).toBe('2026-12-27')
    expect(analyse(demo(), '2026-12-09').expectedBy).toBeUndefined()
  })

  it('knows of unprotected sex in the running cycle only', () => {
    const sex = (date: string) => analyse({ ...demo(), days: { [date]: { unprotectedSex: true } } }, '2026-12-30')
    expect(sex('2026-12-10').sexThisCycle).toBe(true)
    expect(sex('2026-11-26').sexThisCycle).toBe(false)
    expect(sex('2026-12-31').sexThisCycle).toBe(false)
  })

  it('says when the last start is doubtful', () => {
    const doc = demo()
    doc.periods.push(period('2026-12-05', 3))
    expect(analyse(doc, '2026-12-20').doubtful).toBe(true)
    doc.periods.at(-1)!.closeOk = true
    expect(analyse(doc, '2026-12-20').doubtful).toBe(false)
  })

  it('says when predictions wait for the first period after a pause', () => {
    const paused = { ...demo(), pauses: [{ from: '2026-12-01', to: '2026-12-05', reason: 'none' as const }] }
    expect(analyse(paused, '2026-12-09').waiting).toBe(true)
    paused.periods.push(period('2026-12-08', 2))
    expect(analyse(paused, '2026-12-09').waiting).toBe(false)
    expect(analyse(demo(), '2026-12-09').waiting).toBe(false)
  })

  it('says whether a period covers today, and whether it has an end', () => {
    expect(analyse(demoOpen(), '2026-11-28').periodToday).toBe('open')
    expect(analyse(demo(), '2026-12-01').periodToday).toBe('ended')
    expect(analyse(demo(), '2026-12-02').periodToday).toBeNull()
    expect(analyse(docOf([]), '2026-12-02').periodToday).toBeNull()
  })
})

describe('an open period and a day logged as none', () => {
  const at = (days: Doc['days'], today: string, runningOn?: string) => {
    const doc = demoOpen()
    if (runningOn) doc.periods[5]!.runningOn = runningOn
    doc.days = days
    return { doc, a: analyse(doc, today) }
  }
  const bled: Doc['days'] = { '2026-11-27': { flow: 'medium' }, '2026-11-28': { flow: 'medium' } }

  it('stops the logged days before it, and asks for the end', () => {
    const { doc, a } = at({ ...bled, '2026-11-30': { flow: 'none' } }, '2026-11-30')
    expect(a.cycles.at(-1)).toMatchObject({ periodDays: 2, loggedDays: 2, confirmedDays: 2, lastBleeding: '2026-11-28' })
    expect([a.periodToday, a.state.kind]).toEqual([null, 'countdown'])
    expect(prompts(doc, a)).toContainEqual({ kind: 'periodEnd', start: '2026-11-27' })
    expect(dayInfo(a, '2026-11-28').period).toBe('logged')
    expect(dayInfo(a, '2026-11-30').period).toBeNull()
  })

  it('does not lose the period when day 1 says none', () => {
    const { a } = at({ '2026-11-27': { flow: 'none' } }, '2026-11-28')
    expect(a.cycles.at(-1)).toMatchObject({ periodDays: 5, loggedDays: 2 })
    expect(a.periodToday).toBe('open')
  })

  it('goes on when it is said to be still going after that day', () => {
    const { a } = at({ ...bled, '2026-11-29': { flow: 'none' } }, '2026-11-30', '2026-11-30')
    expect(a.cycles.at(-1)).toMatchObject({ loggedDays: 4, confirmedDays: 4, stillGoing: '2026-11-30' })
    expect(a.periodToday).toBe('open')
  })

  it('shows the usual median, and predicts with the lower middle one', () => {
    const doc = docOf(fromLengths([26, 34, 26, 34], '2026-07-01'))
    const a = analyse(doc, '2026-11-01')
    expect([a.median, a.usualMedian]).toEqual([26, 30])
    expect(a.next[0]!.likely).toBe(addDays(a.cycles.at(-1)!.start, 26))
    const uneven = [period('2026-09-01', 4), period('2026-10-01', 7)]
    expect(analyse(docOf(uneven), '2026-11-01').periodLength).toMatchObject({ usual: 4, shown: 5.5 })
  })
})

describe('an open period with bleeding every day', () => {
  const run = (bled: number[], today: string) => {
    const doc = docOf([{ start: '2026-11-27' }])
    doc.days = Object.fromEntries(bled.map((i) => [addDays('2026-11-27', i), { flow: 'light' as const }]))
    return { doc, a: analyse(doc, today) }
  }
  const days = (n: number) => Array.from({ length: n }, (_, i) => i)

  it('keeps counting past 14 days, for the calendar, the state and the prompt too', () => {
    const { doc, a } = run(days(20), '2026-12-16')
    expect(a.cycles[0]).toMatchObject({ periodDays: 20, loggedDays: 20, confirmedDays: 20, lastBleeding: '2026-12-16' })
    expect(a.periodToday).toBe('open')
    expect(prompts(doc, a).map((p) => p.kind)).not.toContain('periodEnd')
    expect(dayInfo(a, '2026-12-16').period).toBe('logged')
  })

  it('stops at the first day past day 14 without bleeding', () => {
    const { a } = run([...days(16), 17, 18], '2026-12-16')
    expect(a.cycles[0]).toMatchObject({ confirmedDays: 16, lastBleeding: '2026-12-12' })
  })
})

describe('fertile days of the running and coming cycles', () => {
  it('use the limits of the period range', () => {
    const a = of([28, 28, 28, 28, 28])
    expect(dayInfo(a, a.today).fertileDays).toEqual({ from: 3, to: 21 })
    // A finished cycle keeps its own length.
    expect(dayInfo(a, '2026-01-03').fertileDays).toEqual({ from: 5, to: 19 })
  })

  it('agree with the range, the cards and the circle in random histories', () => {
    // A fixed seed, so a failure can be repeated.
    let seed = 1
    const rand = (n: number) => (seed = (seed * 48271) % 2147483647) % n
    for (let round = 0; round < 300; round++) {
      const base = 22 + rand(20)
      const lengths = Array.from({ length: 3 + rand(8) }, () => base + rand(9) - 4)
      const doc = docOf(fromLengths(lengths, addDays('2026-01-01', rand(300))))
      const start = doc.periods.at(-1)!.start
      const today = addDays(start, rand(50))
      const a = analyse(doc, today)
      const note = `${round}: ${lengths} on ${today}`
      const from = Math.min(a.median! - 2, a.shortest!) - 23
      const to = Math.max(a.median! + 2, a.longest!) - 9
      if (a.next[0]) {
        expect(daysBetween(start, a.next[0].from) - 23, note).toBe(from)
        expect(daysBetween(start, a.next[0].to) - 9, note).toBe(to)
      }
      for (const d of span(start, addDays(start, 120))) {
        const i = dayInfo(a, d)
        if (i.fertileDays) expect(i.fertileDays, note).toEqual({ from, to })
        const fertile = !!i.fertileDays && i.cycleDay! >= from && i.cycleDay! <= to
        expect(i.chance === 'higher' || i.chance === 'possible', `${note}, ${d}`).toBe(fertile)
        if (i.chance === 'lower') expect(i.cycleDay! < from || i.cycleDay! > to, `${note}, ${d}`).toBe(true)
      }
      const window = fertileWindow(a)
      const on = ['higher', 'possible'].includes(dayInfo(a, today).chance)
      expect(!!window && window.from <= today, note).toBe(on)
    }
  })
})

describe('the last days of a short running cycle', () => {
  it('say "can’t estimate" where an early next period would make them fertile', () => {
    const doc = docOf(fromLengths([22, 22, 22]))
    const start = doc.periods.at(-1)!.start
    const a = analyse(doc, addDays(start, 5))
    const day = (n: number) => dayInfo(a, addDays(start, n - 1))
    expect(day(16)).toMatchObject({ chance: 'lower', phase: 'luteal' })
    for (const n of [17, 20, 21]) expect(day(n)).toMatchObject({ chance: 'unknown', fertile: null, phase: null })
  })

  it('never say "lower" where any start within the range would make the day fertile', () => {
    let seed = 7
    const rand = (n: number) => (seed = (seed * 48271) % 2147483647) % n
    let lower = 0
    for (let round = 0; round < 600; round++) {
      const base = 20 + rand(14)
      const lengths = Array.from({ length: 3 + rand(6) }, () => base + rand(5) - 2)
      const doc = docOf(fromLengths(lengths))
      const start = doc.periods.at(-1)!.start
      const today = addDays(start, rand(40))
      const a = analyse(doc, today)
      if (!a.next[0]) continue
      const { from, to } = a.next[0]
      const low = daysBetween(start, from)
      const high = daysBetween(start, to)
      const starts = span(from > today ? from : today, to > today ? to : today)
      for (const d of span(start, to)) {
        const i = dayInfo(a, d)
        if (i.chance !== 'lower') continue
        lower++
        const fertile = starts.filter((s) => {
          const n = daysBetween(s, d) + 1
          return n >= low - 23 && n <= high - 9
        })
        expect(fertile, `${round}: ${lengths} on ${today}, ${d}`).toEqual([])
      }
    }
    expect(lower).toBeGreaterThan(100)
  })
})

describe('days in coming cycles', () => {
  it('are never "lower": the start of that cycle can still shift', () => {
    const a = analyse(demo(), '2026-12-09')
    const ahead = span('2026-12-25', '2027-03-18').map((d) => dayInfo(a, d))
    expect(ahead.filter((d) => d.chance === 'lower')).toEqual([])
    // A start on the 23rd makes this one cycle day 4, a fertile one.
    expect(dayInfo(a, '2026-12-26')).toMatchObject({ estimatedDay: true, chance: 'unknown' })
    // Nor does it claim a phase that rules the fertile days out.
    expect(ahead.filter((d) => d.chance === 'unknown' && d.phase !== null)).toEqual([])
    expect(dayInfo(a, '2026-12-31').phase).not.toBeNull()
    // The rest of the running cycle still says it.
    expect(dayInfo(a, '2026-12-20').chance).toBe('lower')
  })
})

describe('the fertile side of the circle', () => {
  const fertileOn = (a: ReturnType<typeof analyse>, d: string) => ['higher', 'possible'].includes(dayInfo(a, d).chance)

  it.each([
    ['short cycles', [22, 27, 24]],
    ['irregular cycles', [22, 35, 28]],
    ['usual cycles', [28, 30, 28]],
    ['fertile days that run to the end of the projection', [24, 45, 55]],
  ])('agrees with the cards on every day, with %s', (_, lengths) => {
    const doc = docOf(fromLengths(lengths))
    const start = doc.periods.at(-1)!.start
    for (const today of span(start, addDays(start, 40))) {
      const a = analyse(doc, today)
      const window = fertileWindow(a)
      expect(!!window && window.from <= today, today).toBe(fertileOn(a, today))
      if (window) expect(fertileOn(a, addDays(window.to, 1)), today).toBe(false)
      if (window) expect(span(window.from > today ? window.from : today, window.to).filter((d) => !fertileOn(a, d)), today).toEqual([])
    }
  })
})

it('counts 6 months back by the calendar, as the doctor’s page does', () => {
  const a = analyse(docOf(fromLengths([40, 28, 28, 28], '2026-06-30')), '2026-12-31')
  expect(a.lengths).toEqual([40, 28, 28, 28])
})

it('gives no days to the next period once it is due', () => {
  const days = Object.fromEntries(span('2026-11-27', '2026-12-26').map((d) => [d, { flow: 'light' as const }]))
  const on = (today: string) => analyse({ ...demoOpen(), days }, today).state
  expect(on('2026-12-24')).toEqual({ kind: 'period', day: 28, daysToNext: 1 })
  expect(on('2026-12-25')).toEqual({ kind: 'period', day: 29 })
  expect(on('2026-12-26')).toEqual({ kind: 'period', day: 30 })
})

describe('too long, or too late', () => {
  const bleeding = (to: string) => Object.fromEntries(span('2026-11-27', to).map((d) => [d, { flow: 'heavy' as const }]))

  it('notes a running period confirmed beyond 7 days', () => {
    const prolonged = (days: Doc['days'], extra: Partial<Doc> = {}) =>
      analyse({ ...demoOpen(), days, ...extra }, '2026-12-08').periodLength.prolonged
    expect(prolonged(bleeding('2026-12-03'))).toBe(false)
    expect(prolonged(bleeding('2026-12-04'))).toBe(true)
    // Not confirmed that far, and not while paused.
    expect(prolonged({})).toBe(false)
    expect(prolonged(bleeding('2026-12-08'), { pauses: [{ from: '2026-12-01', reason: 'pregnancy' }] })).toBe(false)
  })

  it('points to a doctor past day 35, whatever else holds', () => {
    const one = docOf([period('2026-08-01')])
    expect(analyse(one, '2026-12-09')).toMatchObject({ state: { kind: 'noPrediction' }, longLate: true })
    const long = docOf(fromLengths([28, 29, 45, 28]))
    const start = long.periods.at(-1)!.start
    expect(analyse(long, addDays(start, 41))).toMatchObject({ state: { kind: 'anyDay' }, longLate: true })
  })

  it('waits with those lines while a countdown still runs', () => {
    const doc = docOf(fromLengths([45, 45, 45]))
    const start = doc.periods.at(-1)!.start
    expect(analyse(doc, addDays(start, 37))).toMatchObject({ state: { kind: 'countdown' }, longLate: false })
    expect(analyse(doc, addDays(start, 45))).toMatchObject({ state: { kind: 'anyDay' }, longLate: true })
  })

  it('knows the pauses after which long bleeding is expected', () => {
    const at = (reason: PauseReason) => analyse({ ...demo(), pauses: [{ from: '2026-12-01', reason }] }, '2026-12-09')
    expect(['afterBirth', 'miscarriage'].map((r) => at(r as PauseReason).longExpected)).toEqual([true, true])
    expect(at('pregnancy').longExpected).toBe(false)
  })

  it('counts those days from the end of a pause', () => {
    const doc = { ...demo(), pauses: [{ from: '2026-12-01', to: '2027-03-01', reason: 'pregnancy' as const }] }
    expect(analyse(doc, '2027-03-02').longLate).toBe(false)
    expect(analyse(doc, '2027-04-05').longLate).toBe(true)
  })

  it('notes a running period over 7 days, also during a pause', () => {
    const doc = { ...demoOpen(), days: bleeding('2026-12-08'), pauses: [{ from: '2026-12-01', reason: 'miscarriage' as const }] }
    expect(analyse(doc, '2026-12-08').longPeriod).toBe(true)
    expect(analyse(doc, '2027-01-08').longPeriod).toBe(false)
    expect(analyse(demo(), '2026-12-01').longPeriod).toBe(false)
  })

  it('points to a doctor when a late cycle passes day 35', () => {
    expect(analyse(demo(), '2026-12-31').longLate).toBe(false) // day 35
    expect(analyse(demo(), '2027-01-01').longLate).toBe(true)
    const paused = { ...demo(), pauses: [{ from: '2026-12-31', reason: 'pregnancy' as const }] }
    expect(analyse(paused, '2027-01-01').longLate).toBe(false)
  })
})

describe('hormonal birth control without a pause', () => {
  const doc = docOf(demo().periods, {}, { birthControl: 'hormonal' })

  it('keeps the countdown and estimates nothing, in any cycle', () => {
    const a = analyse(doc, '2026-12-09')
    expect(a.hormonal).toBe(true)
    expect(a.state).toEqual({ kind: 'countdown', days: 16 })
    expect(a.lengths).toEqual([28, 30, 28, 28, 30])
    for (const d of ['2026-07-20', '2026-11-12', '2026-11-28', '2026-12-09', '2026-12-31'])
      expect(dayInfo(a, d)).toMatchObject({ fertile: null, chance: 'unknown' })
    expect(span('2026-07-06', '2026-12-09').some((d) => dayInfo(a, d).phase)).toBe(false)
    expect(fertileWindow(a)).toBeNull()
  })

  it('leaves an open pause for it to speak for itself, and applies again after it', () => {
    const open: Doc = { ...doc, pauses: [{ from: '2026-12-01', reason: 'hormonal' }] }
    expect(analyse(open, '2026-12-09').hormonal).toBe(false)
    // A pause for another reason says nothing about the cycles on the pill before it.
    const other = analyse({ ...doc, pauses: [{ from: '2026-12-01', reason: 'none' }] }, '2026-12-09')
    expect(dayInfo(other, '2026-11-12')).toMatchObject({ fertile: null, chance: 'unknown' })
    const ended: Doc = { ...doc, pauses: [{ from: '2026-12-01', to: '2026-12-05', reason: 'hormonal' }] }
    expect(analyse(ended, '2026-12-09').hormonal).toBe(true)
  })
})

it('marks every day ovulation can fall on, 10 to 16 days before any start in the range, and the 7 days before it', () => {
  for (const lengths of [[28, 28, 28], [28, 30, 28, 28, 30], [24, 27, 20, 31, 25], [35, 33, 36]]) {
    const doc = docOf(fromLengths(lengths))
    const a = analyse(doc, after(doc))
    for (const next of span(a.next[0]!.from, a.next[0]!.to))
      for (const d of span(addDays(next, -16 - 7), addDays(next, -10)))
        if (d >= a.cycles.at(-1)!.start) expect(dayInfo(a, d).chance, `${lengths}, ${d}`).toMatch(/higher|possible/)
  }
})

describe('the estimated day of ovulation', () => {
  const marked = (doc: Doc, today: string, from: string, to: string) => {
    const a = analyse(doc, today)
    return span(from, to).filter((d) => dayInfo(a, d).ovulation)
  }

  it('is one day in every cycle: by its own length once finished, else by the usual one', () => {
    // Cycles from 28 October (30 days) and 27 November; the next is likely on 25 December.
    expect(marked(demo(), '2026-12-09', '2026-10-28', '2027-01-20')).toEqual(['2026-11-12', '2026-12-10', '2027-01-07'])
  })

  it('is given for irregular cycles too, within their fertile days', () => {
    const lengths = [24, 27, 20, 31, 25]
    const doc = docOf(fromLengths(lengths))
    const start = doc.periods.at(-1)!.start
    const a = analyse(doc, addDays(start, 22))
    expect(a.regularity).toBe('irregular')
    expect(marked(doc, addDays(start, 22), start, addDays(start, 24))).toEqual([addDays(start, 10)])
    expect(dayInfo(a, addDays(start, 10))).toMatchObject({ fertile: 'possible', fertileDays: { from: -3, to: 22 } })
  })

  it('is left out where fertile days are not estimated', () => {
    const all = (doc: Doc) => marked(doc, '2026-12-09', '2026-05-01', '2027-02-28')
    expect(all({ ...demo(), settings: { ...demo().settings, birthControl: 'hormonal' } })).toEqual([])
    expect(all({ ...demo(), periods: demo().periods.slice(-1) })).toEqual([])
  })
})
