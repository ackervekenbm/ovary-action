// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

import { describe, expect, it } from 'vitest'
import { marks, monthGrid, shownDay, whyUnknown } from './calendar.ts'
import { analyse } from './cycle/analyse.ts'
import { addDays } from './cycle/dates.ts'
import { demo, demoOpen, docOf, fromLengths } from './cycle/fixtures.ts'
import type { Doc } from './cycle/types.ts'
import { demoDoc } from './data/demo.ts'

const at = (doc: Doc, date: string, today = '2026-12-09') => marks(analyse(doc, today), doc, date)
const set = (change: Partial<Doc['settings']>, doc = demo()): Doc => ({ ...doc, settings: { ...doc.settings, ...change } })

describe('monthGrid', () => {
  it('starts the week on Sunday or Monday and covers the whole month', () => {
    const sunday = monthGrid('2026-12', 0)
    expect([sunday.length, sunday[0]![0], sunday.at(-1)![6]]).toEqual([5, '2026-11-29', '2027-01-02'])
    const monday = monthGrid('2026-12', 1)
    expect([monday.length, monday[0]![0], monday.at(-1)![6]]).toEqual([5, '2026-11-30', '2027-01-03'])
    expect([...sunday, ...monday].every((week) => week.length === 7)).toBe(true)
  })

  it('needs four to six weeks', () => {
    expect(monthGrid('2026-02', 0)).toHaveLength(4)
    expect(monthGrid('2026-08', 0)).toHaveLength(6)
  })
})

describe('marks', () => {
  it('keeps a band open across a week break and closes it where it ends', () => {
    // Fertile days of the running cycle: 1 to 17 December. The 5th is a Saturday.
    expect(at(demo(), '2026-12-05')).toMatchObject({ band: 'fertile', starts: false, ends: false })
    expect(at(demo(), '2026-12-06')).toMatchObject({ band: 'fertile', starts: false, ends: false })
    expect(at(demo(), '2026-12-17')).toMatchObject({ band: 'fertile', coming: true, ends: true })
    // Expected period, 25 to 29 December, across Saturday the 26th.
    expect(at(demo(), '2026-12-25')).toMatchObject({ band: 'expected', starts: true, ends: false })
    expect(at(demo(), '2026-12-26')).toMatchObject({ band: 'expected', ends: false })
    expect(at(demo(), '2026-12-29')).toMatchObject({ band: 'expected', ends: true })
  })

  it('splits filled from outlined fertile days without a gap, and dots the likeliest', () => {
    expect(at(demo(), '2026-12-09')).toMatchObject({ band: 'fertile', coming: false, likeliest: true, ends: false })
    expect(at(demo(), '2026-12-10')).toMatchObject({ band: 'fertile', coming: true, likeliest: true, starts: false })
    expect(at(demo(), '2026-12-13')).toMatchObject({ likeliest: false })
  })

  it('underlines the days a period may also fall on', () => {
    expect(at(demo(), '2026-12-23')).toMatchObject({ band: null, possible: true })
    expect(at(set({ showPossible: false }), '2026-12-23')).toMatchObject({ band: null, possible: false })
    expect(at(set({ showPossible: false }), '2026-12-25')).toMatchObject({ band: 'expected' })
  })

  it('lets a period win over fertile days', () => {
    // A short history whose possible fertile days reach into the logged period.
    const starts = ['2026-09-20', '2026-10-11', '2026-11-01', '2026-11-22']
    const doc = { ...demo(), periods: starts.map((start) => ({ start, end: start.slice(0, 8) + String(Number(start.slice(8)) + 4).padStart(2, '0') })) }
    expect(at(doc, '2026-11-23', '2026-12-01')).toMatchObject({ band: 'logged', likeliest: false })
  })

  it('shows no fertile days when they are turned off', () => {
    const doc = set({ showFertile: false })
    const a = analyse(doc, '2026-12-09')
    for (const week of [...monthGrid('2026-11', 0), ...monthGrid('2026-12', 0)])
      for (const date of week) {
        const found = marks(a, doc, date)
        expect([found.band === 'fertile', found.likeliest, found.ovulation], date).toEqual([false, false, false])
        const info = shownDay(a, doc, date)
        expect([info.fertile, info.phase === 'fertile'], date).toEqual([null, false])
      }
  })

  it('makes all other days look alike when fertile days are off', () => {
    const doc = set({ showFertile: false })
    const a = analyse(doc, '2026-12-09')
    // The running cycle after its period, up to the next one expected.
    const found = new Set(
      Array.from({ length: 23 }, (_, i) => {
        const { phase, chance, fertile } = shownDay(a, doc, addDays('2026-12-02', i))
        return JSON.stringify({ phase, chance, fertile })
      }),
    )
    expect([...found]).toEqual([JSON.stringify({ phase: null, chance: 'unknown', fertile: null })])
    expect(shownDay(a, doc, '2026-11-28').phase).toBe('period')
    expect(shownDay(analyse(doc, '2026-12-30'), doc, '2026-12-29').phase).toBe('overdue')
  })

  it('has no trace of unprotected sex unless it is turned on', () => {
    const only: Doc = { ...demo(), days: { '2026-11-10': { unprotectedSex: true }, '2026-11-11': { emergencyPill: true } } }
    const none: Doc = demo()
    for (const date of ['2026-11-10', '2026-11-11']) {
      expect(at(only, date)).toMatchObject({ sex: false, entry: false })
      expect(at(only, date).entry).toBe(at(none, date).entry)
    }
    expect(at(set({ showSex: true }, only), '2026-11-10')).toMatchObject({ sex: true, entry: false })
    expect(at(set({ showSex: true }, only), '2026-11-11')).toMatchObject({ entry: true })
  })

  it('marks a day with something written on it', () => {
    expect(at(demoDoc(), '2026-12-09').entry).toBe(true)
    expect(at(demoDoc(), '2026-12-08').entry).toBe(false)
  })
})

describe('whyUnknown', () => {
  const why = (doc: Doc, date: string, today: string, showSex = true) => whyUnknown(analyse(doc, today), date, showSex)

  it('names what holds for the running cycle', () => {
    expect(why(demo(), '2026-12-30', '2026-12-30')).toBe('late')
    expect(why({ ...demo(), periods: demo().periods.slice(-2) }, '2026-12-09', '2026-12-09')).toBe('fewCycles')
    const pill = { ...demo(), days: { '2026-12-01': { unprotectedSex: true, emergencyPill: true } } } satisfies Doc
    expect(why(pill, '2026-12-09', '2026-12-09')).toBe('emergencyPill')
    const paused: Doc = { ...demo(), pauses: [{ from: '2026-12-01', reason: 'none' }] }
    expect(why(paused, '2026-12-09', '2026-12-09')).toBe('paused')
  })

  it('names the emergency pill only when unprotected sex is shown', () => {
    const pill = { ...demo(), days: { '2026-12-01': { unprotectedSex: true, emergencyPill: true } } } satisfies Doc
    expect(why(pill, '2026-12-09', '2026-12-09', false)).toBe('other')
  })

  it('says why a day in a coming cycle cannot be estimated', () => {
    expect(why(demo(), '2026-12-26', '2026-12-09')).toBe('startShifts')
    expect(why(demo(), '2027-03-30', '2026-12-09')).toBe('other')
  })

  it('names the shifting start on the last days of a short cycle', () => {
    const doc = docOf(fromLengths([22, 22, 22]))
    const start = doc.periods.at(-1)!.start
    expect(why(doc, addDays(start, 18), addDays(start, 5))).toBe('startShifts')
  })

  it('names hormonal birth control', () => {
    expect(why(set({ birthControl: 'hormonal' }), '2026-12-09', '2026-12-09')).toBe('hormonal')
    expect(why(set({ birthControl: 'hormonal' }), '2026-07-20', '2026-12-09')).toBe('hormonal')
  })

  it('does not put today’s reason on an earlier cycle', () => {
    expect(why(demo(), '2026-07-20', '2026-12-30')).toBe('other')
  })
})

describe('shownDay with fertile days off', () => {
  it('keeps period days and overdue days, and nothing that places the fertile ones', () => {
    const doc = set({ showFertile: false })
    const day = (date: string, today: string) => shownDay(analyse(doc, today), doc, date)
    expect(day('2026-11-28', '2026-12-09')).toMatchObject({ phase: 'period', chance: 'unknown' })
    expect(day('2026-11-28', '2026-12-09').fertileDays).toBeUndefined()
    expect(day('2026-12-30', '2026-12-30').phase).toBe('overdue')
    expect(day('2026-12-09', '2026-12-09').phase).toBeNull()
  })

  it('does not mark the usual length of a period with no end', () => {
    const doc = set({ showFertile: false }, demoOpen())
    const a = analyse(doc, '2026-12-30')
    // Only 27 November is logged; up to the last day of the passed range every day looks alike.
    const found = new Set(
      Array.from({ length: 30 }, (_, i) => {
        const { phase, chance, fertile } = shownDay(a, doc, addDays('2026-11-28', i))
        return JSON.stringify({ phase, chance, fertile })
      }),
    )
    expect([...found]).toEqual([JSON.stringify({ phase: null, chance: 'unknown', fertile: null })])
  })
})
