// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

import { describe, expect, it } from 'vitest'
import { docOf, period } from '../cycle/fixtures.ts'
import type { Period } from '../cycle/types.ts'
import { addPeriod, endPeriod, movePeriod, offersStart, removePeriod, startPeriod } from './periods.ts'

const today = '2026-12-09'
const after = (periods: Period[], change: (doc: ReturnType<typeof docOf>) => void) => {
  const doc = docOf(structuredClone(periods))
  change(doc)
  return doc.periods
}
const start = (periods: Period[], date: string) => after(periods, (d) => startPeriod(d, date, today))
const nov = period('2026-11-01') // 1 to 5 November

describe('startPeriod', () => {
  it('adds a period, in date order', () => {
    expect(start([nov], '2026-12-01')).toStrictEqual([nov, { start: '2026-12-01' }])
    expect(start([nov], '2026-10-01')).toStrictEqual([{ start: '2026-10-01' }, nov])
  })

  it('changes nothing inside an ended period', () => {
    expect(start([nov], '2026-11-01')).toStrictEqual([nov])
    expect(start([nov], '2026-11-03')).toStrictEqual([nov])
  })

  it('extends an ended period on the day directly after it', () => {
    expect(start([nov], '2026-11-06')).toStrictEqual([{ start: '2026-11-01', end: '2026-11-06' }])
    expect(start([nov], '2026-11-07')).toHaveLength(2)
  })

  it('moves a period’s start on the day directly before it, keeping the rest', () => {
    const later = { start: '2026-11-27', end: '2026-12-01', runningOn: '2026-11-28', missedBefore: false, closeOk: true as const }
    expect(start([nov, later], '2026-11-26')).toStrictEqual([nov, { start: '2026-11-26', end: '2026-12-01', runningOn: '2026-11-28' }])
    expect(start([{ start: '2026-12-09' }], '2026-12-08')).toStrictEqual([{ start: '2026-12-08' }])
    expect(start([nov], '2026-10-30')).toHaveLength(2)
  })

  it('drops the next gap’s answer when the start before it moves', () => {
    const next = { start: '2026-12-05', missedBefore: false }
    expect(start([period('2026-10-02'), next], '2026-10-01')).toStrictEqual([
      { start: '2026-10-01', end: '2026-10-06' },
      { start: '2026-12-05' },
    ])
  })

  it('reopens a period that ended yesterday', () => {
    expect(start([period('2026-12-04')], today)).toStrictEqual([{ start: '2026-12-04', runningOn: today }])
  })

  it('records that a running period is still going', () => {
    const running = [{ start: '2026-12-05' }]
    expect(start(running, today)).toStrictEqual([{ start: '2026-12-05', runningOn: today }])
    expect(start([{ start: '2026-12-04' }], today)).toStrictEqual([{ start: '2026-12-04', runningOn: today }])
  })

  it('does not move a running period for an earlier start', () => {
    const running = { start: '2026-12-08' }
    expect(start([running], '2026-12-02')).toStrictEqual([{ start: '2026-12-02' }, running])
  })

  it('adds nothing inside an earlier period that overlaps a later one', () => {
    const both = [period('2026-11-01', 10), period('2026-11-03', 2)]
    expect(start(both, '2026-11-08')).toStrictEqual(both)
  })

  it('refuses a day after today', () => {
    expect(() => start([], '2026-12-10')).toThrow('after today')
  })
})

describe('endPeriod', () => {
  const end = (periods: Period[], date: string) => after(periods, (d) => endPeriod(d, date, today))

  it('ends the period that began last on or before the day', () => {
    expect(end([nov, { start: '2026-12-01', runningOn: '2026-12-03' }], '2026-12-04')).toStrictEqual([
      nov,
      { start: '2026-12-01', end: '2026-12-04' },
    ])
    expect(end([nov, { start: '2026-12-01' }], '2026-11-04')[0]).toStrictEqual({ start: '2026-11-01', end: '2026-11-04' })
  })

  it('shortens an ended period but never stretches one', () => {
    expect(end([nov], '2026-11-03')).toStrictEqual([{ start: '2026-11-01', end: '2026-11-03' }])
    expect(end([nov], '2026-11-05')).toStrictEqual([nov])
    expect(() => end([nov], '2026-11-06')).toThrow('already ended')
  })

  it('refuses a day after today or before any period', () => {
    expect(() => end([nov], '2026-12-10')).toThrow('after today')
    expect(() => end([nov], '2026-10-31')).toThrow('no period')
  })
})

describe('gap answers', () => {
  const answered = { missedBefore: false, closeOk: true as const }
  const three: Period[] = [period('2026-09-01'), { ...period('2026-10-01'), ...answered }, { ...period('2026-11-01'), ...answered }]
  const [sep, oct, novA] = three as [Period, Period, Period]
  const bare = (p: Period) => period(p.start)

  it('are cleared after a removed period', () => {
    expect(after(three, (d) => removePeriod(d, sep.start))).toStrictEqual([bare(oct), novA])
    expect(after(three, (d) => removePeriod(d, '2026-01-01'))).toStrictEqual(three)
  })

  it('are cleared after an added period', () => {
    const added = start(three, '2026-10-20')
    expect(added).toStrictEqual([sep, oct, { start: '2026-10-20' }, bare(novA)])
  })

  it('are cleared on a moved start and on the one after it', () => {
    const moved = after(three, (d) => movePeriod(d, oct.start, { ...oct, start: '2026-10-02' }, today))
    expect(moved).toStrictEqual([sep, { start: '2026-10-02', end: oct.end }, bare(novA)])
  })

  it('stay, or are set, when no start changes', () => {
    const next = { ...oct, end: '2026-10-06', missedBefore: true, runningOn: undefined }
    expect(after(three, (d) => movePeriod(d, oct.start, next, today))).toStrictEqual([
      sep,
      { start: oct.start, end: '2026-10-06', ...answered, missedBefore: true },
      novA,
    ])
  })

  it('movePeriod refuses a missing period, a taken start and a day after today', () => {
    const move = (from: string, next: Period) => () => after(three, (d) => movePeriod(d, from, next, today))
    expect(move('2026-01-01', sep)).toThrow('no period')
    expect(move(sep.start, bare(oct))).toThrow('already')
    expect(move(sep.start, { start: '2026-12-10' })).toThrow('after today')
    expect(move(sep.start, { start: sep.start, end: '2026-12-10' })).toThrow('after today')
    expect(move(sep.start, { start: sep.start, runningOn: '2026-12-10' })).toThrow('after today')
  })
})

describe('addPeriod', () => {
  it('adds a past period as its own entry and drops the answer for the gap it changes', () => {
    const periods = [period('2026-09-01'), { ...period('2026-11-01'), missedBefore: false }]
    const result = after(periods, (d) => addPeriod(d, { start: '2026-10-01', end: undefined }, today))
    expect(result.map((p) => p.start)).toEqual(['2026-09-01', '2026-10-01', '2026-11-01'])
    expect(result[2]).not.toHaveProperty('missedBefore')
  })

  it('refuses the future and a start that is already there', () => {
    expect(() => after([], (d) => addPeriod(d, { start: '2026-12-10' }, today))).toThrow('after today')
    expect(() => after([period('2026-11-01')], (d) => addPeriod(d, { start: '2026-11-01' }, today))).toThrow('already')
  })
})

it('continues an open period over a day logged as none', () => {
  const doc = docOf([{ start: '2026-11-27' }], { days: { '2026-11-28': { flow: 'none' } } })
  startPeriod(doc, '2026-11-29', '2026-11-29')
  expect(doc.periods).toEqual([{ start: '2026-11-27', runningOn: '2026-11-29' }])
})

it.each([
  ['2026-12-04', false], // day 8 of the period from 27 November
  ['2026-12-11', false], // 14 days after its start
  ['2026-12-12', true],
  ['2026-11-20', true], // before any start
])('asks on %s whether a period started: %s', (date, asks) => {
  expect(offersStart(docOf([{ start: '2026-11-27' }]), date)).toBe(asks)
})
