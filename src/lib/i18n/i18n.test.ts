// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

import { readdirSync, readFileSync } from 'node:fs'
import { basename } from 'node:path'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { en } from './en.ts'
import { detectLanguage, fmtDate, fmtRange, language, m, phoneTexts, setLanguage, weekdays } from './index.svelte.ts'
import { pl } from './pl.ts'

// Every text by its path; functions are called with made-up values.
function texts(node: object, path = ''): [string, string][] {
  return Object.entries(node).flatMap(([key, value]) => {
    const at = path + key
    if (typeof value === 'object') return texts(value as object, `${at}.`)
    if (typeof value === 'string') return [[at, value]]
    const f = value as (...args: unknown[]) => string
    const args = at.endsWith('.pattern') ? [{ what: 'cramps', when: 'period', seen: 3, of: 4 }] : Array(f.length).fill(2)
    return [[at, f(...args)]]
  })
}

beforeEach(() => setLanguage('en'))

describe('messages', () => {
  it.each([
    ['en', en],
    ['pl', pl],
  ])('%s has no empty text', (_, messages) => {
    for (const [at, text] of texts(messages)) expect(text, at).toMatch(/^(?!.*(undefined|NaN|\[object)).*\S/s)
  })

  it('has the same keys in both languages', () => {
    expect(texts(pl).map(([at]) => at).sort()).toEqual(texts(en).map(([at]) => at).sort())
  })

  it.each(['en.ts', 'pl.ts'])('%s never calls a day safe and never shows a percentage', (file) => {
    const code = readFileSync(new URL(file, import.meta.url), 'utf8').replace(/^\s*\/\/.*$/gm, '')
    expect(code.match(/\b(un)?safe|\b(nie)?bezpiecz|%|percent|procent/gi)).toBeNull()
  })

  it.each([
    ['en', en],
    ['pl', pl],
  ])('%s sends urgent cases to 112 and dates the pregnancy test from 21 days after sex', (_, messages) => {
    expect(messages.insights.urgent).toContain('112')
    expect(messages.calendar.lateTest).toContain('21')
    for (const [at, text] of texts(messages)) expect(text, at).not.toMatch(/reliable.*\bnow\b|już wiarygodn/i)
  })

  it('counts Polish days', () => {
    setLanguage('pl')
    expect([1, 2, 5, 22].map((n) => m.common.days(n))).toEqual(['1 dzień', '2 dni', '5 dni', '22 dni'])
    expect([1, 3, 5, 22].map((n) => m.common.cycles(n))).toEqual(['1 cykl', '3 cykle', '5 cykli', '22 cykle'])
    expect(m.calendar.daysToPeriod(1)).toBe('dzień do okresu')
    expect(m.calendar.daysToPeriod(16)).toBe('dni do okresu')
  })

  it('counts English days', () => {
    expect([1, 2].map((n) => m.common.days(n))).toEqual(['1 day', '2 days'])
    expect([1, 16].map((n) => m.calendar.daysToPeriod(n))).toEqual(['day to period', 'days to period'])
  })

  it('switches language', () => {
    expect(m.nav.calendar).toBe('Calendar')
    setLanguage('pl')
    expect(language()).toBe('pl')
    expect(m.nav.calendar).toBe('Kalendarz')
  })
})

describe('dates', () => {
  it('writes Polish months alone and inside a date', () => {
    setLanguage('pl')
    expect(fmtDate('2026-12-09', 'month')).toBe('grudzień 2026')
    expect(fmtDate('2026-12', 'month')).toBe('grudzień 2026')
    expect(fmtDate('2026-12-09', 'day')).toBe('9')
    expect(fmtDate('2026-12-09', 'dayMonth')).toBe('9 grudnia')
    expect(fmtDate('2026-12-09', 'weekdayDayMonth')).toBe('środa, 9 grudnia')
    expect(fmtDate('2026-12-09', 'full')).toBe('9 grudnia 2026')
  })

  it('writes English dates', () => {
    expect(fmtDate('2026-12-09', 'month')).toBe('December 2026')
    expect(fmtDate('2026-12-09', 'dayMonth')).toBe('9 December')
  })

  it('writes a range within and across months', () => {
    const plain = (s: string) => s.replace(/\s/g, ' ')
    expect(plain(fmtRange('2026-12-23', '2026-12-27'))).toMatch(/^23 ?– ?27 December$/)
    expect(plain(fmtRange('2026-12-28', '2027-01-02'))).toMatch(/28 December 2026 – 2 January 2027/)
  })

  it('writes short dates and ranges', () => {
    const plain = (s: string) => s.replace(/\s/g, ' ').replace(/ ?– ?/, '–')
    expect(fmtDate('2026-12-27', 'short')).toBe('27 Dec')
    expect(plain(fmtRange('2026-12-23', '2026-12-27', 'short'))).toBe('23–27 Dec')
    setLanguage('pl')
    expect(fmtDate('2026-12-27', 'short')).toBe('27 gru')
    // May alone comes out of Intl in the wrong case.
    expect(fmtDate('2026-05-03', 'short')).toBe('3 maja')
    expect(fmtDate('2026-05-03', 'shortYear')).toBe('3 maja 2026')
    expect(plain(fmtRange('2026-05-01', '2026-05-05', 'short'))).toBe('1–5 maja')
    expect(plain(fmtRange('2026-12-23', '2026-12-27', 'short'))).toBe('23–27 gru')
  })

  it('starts the week on the chosen day', () => {
    expect(weekdays(0)[0]).toBe('Sun')
    expect(weekdays(1)).toEqual(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'])
    setLanguage('pl')
    expect(weekdays(0)).toEqual(['niedz.', 'pon.', 'wt.', 'śr.', 'czw.', 'pt.', 'sob.'])
  })
})

// The browser draws these itself, with words in the phone's language.
it.each<[RegExp, string?]>([
  [/type="file"/, 'FilePicker.svelte'],
  [/type="(date|month|week|time|datetime-local)"/, 'DateField.svelte'],
  [/\s(required|pattern=|minlength=)/],
  [/(?<![.\w])(window\.)?(alert|confirm|prompt)\(/],
])('leaves no words to the browser: %s', (drawn, except) => {
  const files = readdirSync('src', { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.svelte'))
  const found = files.filter((f) => drawn.test(readFileSync(`src/${f}`, 'utf8')))
  expect(found.map((f) => basename(f))).toEqual(except ? [except] : [])
})

it('names the menus of the phone in its own language', () => {
  vi.stubGlobal('navigator', { language: 'pl-PL' })
  expect(phoneTexts()).toBe(pl)
  // A phone in a language the app does not speak: the one on screen.
  vi.stubGlobal('navigator', { language: 'nl-BE' })
  expect(phoneTexts()).toBe(en)
  vi.unstubAllGlobals()
})

describe('detectLanguage', () => {
  it.each([
    [['pl-PL'], 'pl'],
    [['nl-BE'], 'en'],
    [['nl-BE', 'pl'], 'pl'],
    [['en-US', 'pl-PL'], 'en'],
    [[], 'en'],
  ])('%j gives %s', (list, expected) => expect(detectLanguage(list)).toBe(expected))
})

it('leaves the years out of a short range around New Year', () => {
  expect(fmtRange('2026-12-26', '2027-01-04', 'short')).toBe('26 Dec – 4 Jan')
  setLanguage('pl')
  expect(fmtRange('2026-12-26', '2027-01-04', 'short')).toBe('26 gru – 4 sty')
})
