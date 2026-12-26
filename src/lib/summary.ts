// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

// What the doctor's page says about the chosen dates. Logged facts only, nothing predicted.
import { ageOn, analyse, cycleStats } from './cycle/analyse.ts'
import { addDays, daysBetween, monthsBefore } from './cycle/dates.ts'
import { patterns } from './cycle/patterns.ts'
import type { DayEntry, Doc, Flow, Symptom } from './cycle/types.ts'

export type Bleeding = Exclude<Flow, 'none'>
export type Row = {
  start: string
  period: 'ended' | 'ongoing' | 'noEnd'
  bleeding?: number // days, when it has an end
  soFar?: number // days of a running period, once over 7
  lastBleeding?: string // without an end, what was logged or said
  stillGoing?: string
  length?: number // only when the whole cycle lies within the dates
  day?: number // of the running cycle, when the dates reach today
  counted: boolean // its length is part of the figures
  flow?: Bleeding
}

const flows: Bleeding[] = ['spotting', 'light', 'medium', 'heavy']

export function rangeProblem(from: string, to: string, today: string): 'missing' | 'future' | 'order' | null {
  if (!from || !to) return 'missing'
  if (to > today) return 'future'
  return from > to ? 'order' : null
}

// The dates must have passed rangeProblem.
export function summary(doc: Doc, from: string, to: string, opts: { notes: boolean; sex: boolean }, today: string) {
  const a = analyse(doc, today)
  const within = (date: string) => date >= from && date <= to
  const days = Object.entries(doc.days)
    .filter(([date]) => within(date))
    .sort(([x], [y]) => x.localeCompare(y))
  const datesWith = (has: (e: DayEntry) => unknown) => days.filter(([, e]) => has(e)).map(([date]) => date)
  const flowOn = (date: string) => {
    const flow = doc.days[date]?.flow
    return flow === 'none' ? undefined : flow
  }

  // A row for every period that starts within the dates.
  const cycles = a.cycles.filter((c) => within(c.start))
  // Its cycle is whole only if the day before the next start is within them too.
  const whole = (c: (typeof cycles)[number]) => !!c.end && c.end <= to
  const row = (c: (typeof cycles)[number]): Row => {
    const running = c === a.cycles.at(-1) && a.periodToday === 'open'
    const period = Array.from({ length: c.loggedDays }, (_, i) => flowOn(addDays(c.start, i)))
    return {
      start: c.start,
      period: !c.open ? 'ended' : running ? 'ongoing' : 'noEnd',
      bleeding: c.open ? undefined : c.confirmedDays,
      soFar: running && c.confirmedDays > 7 ? c.confirmedDays : undefined,
      lastBleeding: c.lastBleeding,
      stillGoing: c.stillGoing,
      length: whole(c) ? c.length : undefined,
      day: !c.end && to === today ? daysBetween(c.start, today) + 1 : undefined,
      counted: whole(c) && c.counted,
      flow: flows.findLast((f) => period.includes(f)),
    }
  }
  const rows = cycles.map(row)
  // A period that began before the first date and reaches it: named, never part of the figures.
  const before = a.cycles.findLast((c) => c.start < from)
  const earlier =
    before && addDays(before.start, before.confirmedDays - 1) >= from ? { ...row(before), counted: false } : undefined
  const lengths = rows.flatMap((r) => (r.counted ? [r.length!] : []))
  const age = ageOn(doc, today)
  const stats = cycleStats(lengths, age)
  const { shortest, longest, limit, provisional } = stats
  // The limit for a regular cycle is meant for 6 months, so a longer range gets no label.
  const longRange = from < monthsBefore(to, 6) && (stats.regularity === 'regular' || stats.regularity === 'irregular')

  // The entries and cycles within the dates, counted the way Insights counts them.
  const found = patterns(
    { ...doc, days: Object.fromEntries(days) },
    { ...a, cycles: cycles.map((c) => (whole(c) ? c : { ...c, length: undefined })) },
  )

  const inPeriod = (date: string) => a.cycles.some((c) => date >= c.start && date < addDays(c.start, c.loggedDays))
  const symptoms = new Map<Symptom, number>()
  for (const [, e] of days)
    for (const s of e.symptoms ?? []) if (s !== 'bleedingAfterSex') symptoms.set(s, (symptoms.get(s) ?? 0) + 1)

  return {
    from,
    to,
    birthYear: doc.settings.birthYear,
    age,
    lastPeriod: a.cycles.at(-1)?.start,
    // Set when the last start is under 15 days after this one and both are not confirmed as right.
    doubtedAfter: a.doubtful ? a.cycles.at(-2)!.start : undefined,
    rows,
    earlier,
    counted: lengths.length,
    leftOut: rows.filter((r) => r.length !== undefined && !r.counted).length,
    median: stats.usualMedian,
    shortest,
    longest,
    regularity: longRange ? ('longRange' as const) : stats.regularity,
    limit,
    provisional,
    // The likeliest fertile days are an estimate, so what repeats on them stays off this page.
    patterns: found.filter((p) => p.when !== 'fertile'),
    between: days.flatMap(([date]) => (flowOn(date) && !inPeriod(date) ? [{ date, flow: flowOn(date)! }] : [])),
    afterSex: datesWith((e) => e.symptoms?.includes('bleedingAfterSex')),
    symptoms: [...symptoms].map(([symptom, n]) => ({ symptom, days: n })).sort((x, y) => y.days - x.days),
    painStopped: datesWith((e) => e.painStoppedMe),
    birthControl: doc.settings.birthControl,
    pauses: doc.pauses
      .filter((p) => p.from <= to && (!p.to || p.to >= from))
      // An end that has not come yet is a plan, not a fact.
      .map((p) => (p.to && p.to >= today ? { from: p.from, reason: p.reason } : p)),
    pills: datesWith((e) => e.emergencyPill),
    sex: opts.sex ? datesWith((e) => e.unprotectedSex) : undefined,
    notes: opts.notes ? days.flatMap(([date, e]) => (e.note ? [{ date, text: e.note }] : [])) : undefined,
  }
}

export type Summary = ReturnType<typeof summary>
