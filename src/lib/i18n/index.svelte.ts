// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

// The language on screen, its texts and its dates. Reading any of them in a component follows a language change.
import { en, type Messages } from './en.ts'
import { pl } from './pl.ts'

export type { Messages }
export type Language = 'en' | 'pl'

const messages: Record<Language, Messages> = { en, pl }
const locales: Record<Language, string> = { en: 'en-GB', pl: 'pl-PL' }

let current = $state<Language>('en')

export const language = (): Language => current
export const setLanguage = (next: Language): void => {
  current = next
}

export const m: Messages = new Proxy({} as Messages, {
  get: (_, group) => messages[current][group as keyof Messages],
})

// The texts in the phone's own language, for naming its menus. If the app does not speak it: those on screen.
export const phoneTexts = (): Messages =>
  messages[navigator.language.toLowerCase().split('-')[0] as Language] ?? messages[current]

// The first of the phone's languages that the app speaks.
export function detectLanguage(list: readonly string[]): Language {
  const found = list.map((tag) => tag.toLowerCase().split('-')[0]).find((tag) => tag === 'en' || tag === 'pl')
  return (found as Language | undefined) ?? 'en'
}

const styles = {
  day: { day: 'numeric' },
  dayMonth: { day: 'numeric', month: 'long' },
  short: { day: 'numeric', month: 'short' },
  weekdayDayMonth: { weekday: 'long', day: 'numeric', month: 'long' },
  month: { month: 'long', year: 'numeric' },
  full: { day: 'numeric', month: 'long', year: 'numeric' },
  numeric: { day: '2-digit', month: '2-digit', year: 'numeric' },
  shortYear: { day: 'numeric', month: 'short', year: 'numeric' },
} satisfies Record<string, Intl.DateTimeFormatOptions>

// A date string parses as UTC midnight, so it is formatted in UTC too.
const formatter = (options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat(locales[current], { timeZone: 'UTC', ...options })

// Polish "maj" alone among the short months comes out in the nominative; beside a day it is "maja".
const genitive = (text: string, style: keyof typeof styles) =>
  current === 'pl' && style.startsWith('short') ? text.replace(/\bmaj\b/, 'maja') : text

export const fmtDate = (date: string, style: keyof typeof styles): string =>
  genitive(formatter(styles[style]).format(Date.parse(date)), style)

// A moment, in the phone's time zone.
export const fmtTime = (ms: number): string =>
  new Intl.DateTimeFormat(locales[current], { dateStyle: 'medium', timeStyle: 'short' }).format(ms)

export const locale = (): string => locales[current]

export const fmtRange = (from: string, to: string, style: 'dayMonth' | 'short' | 'full' = 'dayMonth'): string =>
  // Around New Year `formatRange` adds both years, which a short range has no room for.
  style === 'short' && from.slice(0, 4) !== to.slice(0, 4)
    ? `${fmtDate(from, style)} – ${fmtDate(to, style)}`
    : genitive(formatter(styles[style]).formatRange(Date.parse(from), Date.parse(to)), style)

// A period with no end, in words: what it is, then what was logged or said about it, if anything.
export function openPeriod(
  running: boolean,
  { lastBleeding, stillGoing }: { lastBleeding?: string; stillGoing?: string },
  date: (d: string) => string,
): [string, string?] {
  const t = m.doctor
  return [
    running ? t.ongoing : t.noEnd,
    stillGoing ? t.stillGoingOn(date(stillGoing)) : lastBleeding ? t.lastBleeding(date(lastBleeding)) : undefined,
  ]
}

export function weekdays(start: 0 | 1): string[] {
  const format = formatter({ weekday: 'short' })
  // 4 January 1970 was a Sunday.
  return Array.from({ length: 7 }, (_, i) => format.format(Date.UTC(1970, 0, 4 + start + i)))
}
