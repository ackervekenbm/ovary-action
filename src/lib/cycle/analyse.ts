// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

// Everything the screens show about the cycle, calculated from (document, today). Nothing here is stored.
import { addDays, daysBetween, monthsBefore } from './dates.ts'
import type { Doc, Pause, PauseReason, Period } from './types.ts'

export type Range = { from: string; likely: string; to: string }
export type State =
  | { kind: 'empty' }
  | { kind: 'paused'; reason: PauseReason }
  | { kind: 'noPrediction' }
  | { kind: 'countdown'; days: number }
  | { kind: 'anyDay' }
  | { kind: 'late'; days: number }
  | { kind: 'period'; day: number; daysToNext?: number }
export type Cycle = {
  start: string
  end?: string // the day before the next start; unset while running
  length?: number
  periodDays: number // the logged length, or while `open` as far as it may run
  loggedDays: number // of those, the ones to show as logged
  confirmedDays: number // up to the given end, or the last day it was said or logged to be still going
  lastBleeding?: string // while `open`: the last day of it with bleeding logged
  stillGoing?: string // while `open`: the day it was said to be still going, if later than that
  open: boolean // the period has no logged end
  unknown: boolean // touches a pause, holds an emergency pill, misses an entry or has a doubtful start: no fertile estimate
  askGap: boolean // so long that an entry may be missing, and that has not been answered
  counted: boolean // may be used for predictions
}
export type Analysis = {
  today: string
  state: State
  next: Range[]
  basis: 'history' | 'typed' | 'none'
  used: Cycle[] // the cycles the figures come from
  lengths: number[]
  median?: number // the lower middle one, which predictions use
  usualMedian?: number // the one to show
  shortest?: number
  longest?: number
  limit: number // the largest difference that still counts as regular at this age
  regularity: 'regular' | 'irregular' | 'unlabelled' | 'tooFew'
  provisional: boolean
  unusual: 'short' | 'long' | null
  periodLength: { usual: number; shown: number; min?: number; max?: number; prolonged: boolean } // shown: the usual median
  longLate: boolean // past day 35 without a period, no countdown or pause; counted from the end of a later pause
  longExpected: boolean // paused after a birth or miscarriage, where bleeding often lasts over 7 days
  longPeriod: boolean // the period covering today is confirmed beyond 7 days, paused or not
  hormonal: boolean // hormonal birth control with no pause for it: nothing fertile is estimated, in any cycle
  cycles: Cycle[]
  unreliable: boolean
  doubtful: boolean // the last start is under 15 days after the one before, unanswered
  waiting: boolean // no prediction until a period is logged after a pause
  expectedBy?: string // while late: the last day of the range that has passed
  sexThisCycle: boolean // unprotected sex logged since the last start
  periodToday: 'open' | 'ended' | null // the last period covers today: without or with a logged end
  pauses: Pause[] // those that have started
}
export type DayInfo = {
  cycleDay?: number
  length?: number // the cycle length this day is placed by
  fertileDays?: { from: number; to: number } // the possible cycle days, when they can be estimated
  estimatedDay: boolean
  period: 'logged' | 'expected' | 'possible' | null
  fertile: 'possible' | 'higher' | null
  ovulation?: boolean // the one day it is estimated on; it can fall on others
  chance: 'higher' | 'possible' | 'lower' | 'unknown'
  phase: 'period' | 'after' | 'fertile' | 'luteal' | 'late' | 'overdue' | null
}

// For predictions: the lower middle value of an even count, so they fall on a whole day.
const lowerMedian = (values: number[]) => values.toSorted((a, b) => a - b)[(values.length - 1) >> 1]!

// For showing: the mean of the two middle values of an even count, as a doctor means "median".
export const usualMedian = (values: number[]) => {
  const sorted = values.toSorted((a, b) => a - b)
  return (sorted[(sorted.length - 1) >> 1]! + sorted[sorted.length >> 1]!) / 2
}

// The shortest and longest cycle still expected: those of the history, and at least 2 days around the median.
const expectedSpan = (median: number, shortest: number, longest: number) =>
  [Math.min(median - 2, shortest), Math.max(median + 2, longest)] as const

// The last 6 months, or the latest 6 if that leaves fewer than 3, none older than 12 months. Items are oldest first.
function recent<T extends { start: string }>(items: T[], today: string): T[] {
  const since = monthsBefore(today, 6)
  const lately = items.filter((i) => i.start >= since)
  if (lately.length >= 3) return lately
  const year = monthsBefore(today, 12)
  return items.filter((i) => i.start >= year).slice(-6)
}

// The cycle day ovulation is estimated on: 14 days before the end of the cycle, but never on its first.
// https://www.nhs.uk/conditions/periods/fertility-in-the-menstrual-cycle/
export const ovulationDay = (length: number) => Math.max(length - 14, 2)

export const inPause = (pauses: Pause[], date: string) => pauses.some((p) => p.from <= date && (!p.to || date <= p.to))

export const ageOn = (doc: Doc, today: string) =>
  doc.settings.birthYear ? Number(today.slice(0, 4)) - doc.settings.birthYear : undefined

// The one place figures and labels come from, for any set of counted cycle lengths.
export function cycleStats(lengths: number[], age: number | undefined) {
  const n = lengths.length
  const mid = n ? lowerMedian(lengths) : undefined
  const shown = n ? usualMedian(lengths) : undefined
  const shortest = n ? Math.min(...lengths) : undefined
  const longest = n ? Math.max(...lengths) : undefined
  const limit = age && ((age >= 18 && age <= 25) || (age >= 42 && age <= 45)) ? 9 : 7
  let regularity: 'regular' | 'irregular' | 'unlabelled' | 'tooFew' = 'tooFew'
  if (n >= 3) {
    if (age && (age < 18 || age > 45)) regularity = 'unlabelled'
    else regularity = longest! - shortest! <= limit ? 'regular' : 'irregular'
  }
  return {
    median: mid,
    usualMedian: shown,
    shortest,
    longest,
    limit,
    regularity,
    provisional: (regularity === 'regular' || regularity === 'irregular') && n <= 5,
    unusual: n < 3 ? null : shown! < 21 ? ('short' as const) : shown! > 35 ? ('long' as const) : null,
  }
}

// Oldest first, one per start date (the one with an end), none in the future, no end after today.
function periodsUpTo(doc: Doc, today: string): Period[] {
  const byStart = new Map<string, Period>()
  for (const p of doc.periods) if (p.start <= today && !byStart.get(p.start)?.end) byStart.set(p.start, p)
  return [...byStart.values()]
    .map((p) => (p.end && p.end > today ? { ...p, end: today } : p))
    .sort((a, b) => a.start.localeCompare(b.start))
}

export function analyse(doc: Doc, today: string): Analysis {
  const periods = periodsUpTo(doc, today)
  const pauses = doc.pauses.filter((p) => p.from <= today)

  const logged = periods.flatMap((p) => (p.end ? [{ start: p.start, days: daysBetween(p.start, p.end) + 1 }] : []))
  const periodDays = recent(logged, today).map((p) => p.days)
  const usual = periodDays.length ? lowerMedian(periodDays) : 5
  const periodLength = {
    usual,
    shown: periodDays.length ? usualMedian(periodDays) : 5,
    min: periodDays.length ? Math.min(...periodDays) : undefined,
    max: periodDays.length ? Math.max(...periodDays) : undefined,
  }
  const openPause = pauses.find((p) => !p.to || p.to >= today)
  const hormonal = doc.settings.birthControl === 'hormonal' && openPause?.reason !== 'hormonal'

  const pills = Object.keys(doc.days).filter((d) => doc.days[d]!.emergencyPill)
  const bleeding = Object.keys(doc.days).filter(
    (d) => d <= today && ['light', 'medium', 'heavy'].includes(doc.days[d]!.flow ?? ''),
  )
  const none = Object.keys(doc.days)
    .filter((d) => d <= today && doc.days[d]!.flow === 'none')
    .sort()
  // A start under 15 days after the previous one is not trusted until both are confirmed as right.
  const doubtful = periods.map((p, i) => i > 0 && !p.closeOk && daysBetween(periods[i - 1]!.start, p.start) < 15)
  const spans = periods.map((p, i) => {
    const next = periods[i + 1]
    const end = next && addDays(next.start, -1)
    const length = next && daysBetween(p.start, next.start)
    const paused = pauses.some((x) => x.from <= (end ?? today) && (!x.to || x.to >= p.start))
    return { p, next, end, length, paused }
  })
  const ordinary = spans.flatMap((s, i) =>
    s.length && !s.paused && !s.next!.missedBefore && !doubtful[i] && !doubtful[i + 1] ? [s.length] : [],
  )
  const askFrom = ordinary.length ? 1.75 * lowerMedian(ordinary) : Infinity

  const cycles: Cycle[] = spans.map(({ p, next, end, length, paused }, i) => {
    const askGap = !paused && !!next && next.missedBefore === undefined && length! >= askFrom
    const pill = pills.some((d) => d >= p.start && (!end || d <= end))
    const excluded = paused || pill || askGap || !!next?.missedBefore || !!doubtful[i] || !!doubtful[i + 1]
    // With hormonal birth control the lengths still time the countdown; only the estimates go.
    const unknown = excluded || hormonal
    // A pause with a reason restarts history: nothing that began before it ended counts again.
    const restarted = pauses.some((x) => x.reason !== 'none' && p.start <= (x.to ?? today))

    // An open period runs to the latest of the usual length, "still going" and bleeding
    // within 14 days of its start, or later while it goes on day after day, before the next one. A day logged as "None" after the start
    // ends that, unless it was said later to be still going.
    const day14 = addDays(p.start, 13)
    const since = p.runningOn ?? p.start
    const stop = none.find((d) => d > since && (!next || d < next.start))
    const bled = bleeding
      .filter((d) => d >= p.start && (!next || d < next.start) && (!stop || d < stop))
      .sort()
    let confirmed = since
    let lastBleeding: string | undefined
    for (const d of bled) {
      if (d > day14 && d > addDays(confirmed, 1)) break
      lastBleeding = d
      if (d > confirmed) confirmed = d
    }
    const latest = stop ? confirmed : [addDays(p.start, usual - 1), confirmed].sort().at(-1)!
    const runsTo = p.end ?? (end && end < latest ? end : latest)
    // While it can still be running it is logged up to today, afterwards only as far as confirmed.
    const loggedTo = p.end ?? (!next && today <= runsTo ? today : end && end < confirmed ? end : confirmed)
    const knownTo = [p.end ?? (end && end < confirmed ? end : confirmed), today].sort()[0]!
    return {
      start: p.start,
      end,
      length,
      periodDays: daysBetween(p.start, runsTo) + 1,
      loggedDays: daysBetween(p.start, loggedTo) + 1,
      confirmedDays: daysBetween(p.start, knownTo) + 1,
      lastBleeding: p.end ? undefined : lastBleeding,
      stillGoing: !p.end && p.runningOn && p.runningOn > (lastBleeding ?? '') ? p.runningOn : undefined,
      open: !p.end,
      unknown,
      askGap,
      counted: !!next && !excluded && !restarted,
    }
  })

  const used = recent(
    cycles.filter((c) => c.counted),
    today,
  )
  const lengths = used.map((c) => c.length!)
  const stats = cycleStats(lengths, ageOn(doc, today))
  const { median: mid, shortest, longest } = stats
  const n = lengths.length

  const last = cycles.at(-1)
  const typed = doc.settings.typicalCycle
  const basis = n ? 'history' : typed && last && !doubtful.at(-1) ? 'typed' : 'none'
  // After a pause, predictions wait for the next logged period.
  const waiting = pauses.some((p) => p.to && p.to < today && last && last.start <= p.to)

  let next: Range[] = []
  let lateBy = 0
  let expectedBy: string | undefined
  if (basis !== 'none' && !openPause && !waiting) {
    const [low, likely, high] = mid
      ? [expectedSpan(mid, shortest!, longest!)[0], mid, expectedSpan(mid, shortest!, longest!)[1]]
      : [typed! - 7, typed!, typed! + 7]
    next = [1, 2, 3].map((k) => ({
      from: addDays(last!.start, k * low),
      // A first start that has moved to today keeps a cycle between it and the later ones.
      likely: [addDays(last!.start, k * likely), k > 1 ? addDays(today, (k - 1) * likely) : ''].sort()[1]!,
      to: addDays(last!.start, k * high),
    }))
    lateBy = Math.max(0, daysBetween(next[0]!.to, today))
    if (lateBy) {
      expectedBy = next[0]!.to
      next = []
    }
  }

  let state: State
  const day = last ? daysBetween(last.start, today) + 1 : 0
  const periodToday = last && day <= last.periodDays ? (last.open ? 'open' : 'ended') : null
  if (openPause) state = { kind: 'paused', reason: openPause.reason }
  else if (!last) state = { kind: 'empty' }
  else if (periodToday) {
    const ahead = next[0] ? daysBetween(today, next[0].likely) : 0
    state = { kind: 'period', day, ...(ahead > 0 && { daysToNext: ahead }) }
  } else if (lateBy) state = { kind: 'late', days: lateBy }
  else if (!next[0]) state = { kind: 'noPrediction' }
  else if (today >= next[0].likely) state = { kind: 'anyDay' }
  else state = { kind: 'countdown', days: daysBetween(today, next[0].likely) }

  // Days without a period start over where a pause ended.
  const since = [last?.start, ...pauses.map((p) => (p.to && p.to < today ? p.to : undefined))].filter(Boolean).sort().at(-1)

  return {
    today,
    state,
    next,
    basis,
    used,
    lengths,
    ...stats,
    // An open period counts once confirmed beyond 7 days, but not during a pause.
    periodLength: {
      ...periodLength,
      prolonged: recent(
        cycles.filter((c) => !c.open || (!openPause && c.confirmedDays > 7)),
        today,
      ).some((c) => c.confirmedDays > 7),
    },
    // A countdown still running means the usual cycle is longer than that.
    longLate: !!last && !openPause && !periodToday && state.kind !== 'countdown' && daysBetween(since!, today) + 1 > 35,
    longExpected: openPause?.reason === 'afterBirth' || openPause?.reason === 'miscarriage',
    longPeriod: !!periodToday && last!.confirmedDays > 7,
    hormonal,
    cycles,
    unreliable: !!last?.unknown && pills.some((d) => d >= last.start),
    doubtful: !!doubtful.at(-1),
    waiting: waiting && !openPause,
    expectedBy,
    sexThisCycle: !!last && Object.keys(doc.days).some((d) => d >= last.start && d <= today && doc.days[d]!.unprotectedSex),
    periodToday,
    pauses,
  }
}

export function dayInfo(a: Analysis, date: string): DayInfo {
  const current = a.cycles.findLast((c) => c.start <= date)
  if (!current) return { estimatedDay: false, period: null, fertile: null, chance: 'unknown', phase: null }

  const { usual } = a.periodLength
  const lastUsualDay = (start: string) => addDays(start, usual - 1)
  const within = (c: Cycle, days: number) => date >= c.start && date <= addDays(c.start, days - 1)
  const logged = a.cycles.some((c) => within(c, c.loggedDays))
  // A likely start already past moves to today.
  const starts = a.next.map((r) => (r.likely > a.today ? r.likely : a.today))
  const expected =
    a.state.kind !== 'paused' &&
    (starts.some((s) => date >= s && date <= lastUsualDay(s)) ||
      a.cycles.some((c) => c.open && within(c, c.periodDays)))
  const paused = inPause(a.pauses, date)
  const period = logged
    ? 'logged'
    : expected && !paused
      ? 'expected'
      : date >= a.today && a.next.some((r) => date >= r.from && date <= lastUsualDay(r.to))
        ? 'possible'
        : null

  // Days after today may belong to a projected cycle.
  const ahead = date > a.today ? starts.findLastIndex((s) => s <= date) : -1
  const start = ahead < 0 ? current.start : starts[ahead]!
  const day = daysBetween(start, date) + 1
  const finished = !!current.end
  const late = a.state.kind === 'late' ? a.state.days : 0
  const nothing = { estimatedDay: ahead >= 0, period, fertile: null, chance: 'unknown', phase: null } as const
  // Nothing is projected past the third cycle, or at all without a prediction.
  if ((ahead === 2 && day > (a.median ?? daysBetween(a.next[1]!.likely, a.next[2]!.likely))) ||
      (date > a.today && !finished && !a.next.length))
    return nothing

  // A finished cycle speaks for itself; the running and later ones need 3 cycles of history.
  let spec: { shortest: number; median: number; longest: number; regular: boolean } | null = null
  if (finished) {
    const length = current.length!
    if (!current.unknown) spec = { shortest: length, median: length, longest: length, regular: true }
  } else if (a.lengths.length >= 3 && !current.unknown && a.state.kind !== 'paused') {
    // The same limits as the period range, so no day the range allows to be fertile says "lower".
    const [shortest, longest] = expectedSpan(a.median!, a.shortest!, a.longest!)
    spec = { shortest, median: a.median!, longest, regular: a.regularity === 'regular' }
  }
  if (paused) spec = null

  // Ovulation falls 10 to 16 days before the next period, which starts on day length + 1, and sperm can live 7 days.
  // One day more at the start, to be careful.
  // https://www.nhs.uk/conditions/periods/fertility-in-the-menstrual-cycle/
  const fertileDays = spec ? { from: spec.shortest - 23, to: spec.longest - 9 } : undefined
  const possible = !!fertileDays && day >= fertileDays.from && day <= fertileDays.to
  const higher = possible && spec!.regular && day >= spec!.median - 16 && day <= spec!.median - 12
  const level = higher ? 'higher' : possible ? 'possible' : null
  // While late, the running cycle keeps the fertile marks it showed and says nothing about its other days.
  if (late && !finished && !level) spec = null

  // In a short cycle, a next period at the early end of its range makes the last days before it fertile.
  const early = !finished && ahead < 0 && !!a.next[0] ? [a.next[0].from, a.today].sort()[1]! : undefined
  const shifts = !level && !!spec && !!early && daysBetween(early, date) + 1 >= spec.shortest - 23

  let phase: DayInfo['phase'] = null
  if (paused) phase = null
  else if (late && !finished && !logged && date <= a.today && date > addDays(a.today, -late)) phase = 'overdue'
  else if (a.hormonal) phase = null
  else if (logged) phase = 'period'
  // Outside the fertile days of a coming cycle: a phase would rule out what a shifted start allows.
  else if (spec && !shifts && (ahead < 0 || level)) {
    if (day <= (ahead < 0 ? current.periodDays : usual)) phase = 'period'
    else if (level) phase = 'fertile'
    else if (day < spec.shortest - 23) phase = 'after'
    // The 5 days before the next likely start, and any after it.
    else phase = day > spec.median - 5 ? 'late' : 'luteal'
  }

  const fertile = period === 'logged' || period === 'expected' ? null : level

  return {
    cycleDay: day,
    length: spec?.median,
    fertileDays: spec ? fertileDays : undefined,
    estimatedDay: ahead >= 0,
    period,
    fertile,
    ovulation: !!fertile && day === ovulationDay(spec!.median),
    // In a coming cycle the start can still move, and with it the fertile days.
    chance: !spec ? 'unknown' : (level ?? (spec.regular && ahead < 0 && !shifts ? 'lower' : 'unknown')),
    phase,
  }
}

// The fertile days of the running cycle, or else of the next one, as the cards say them day by day.
export function fertileWindow(a: Analysis): { from: string; to: string } | null {
  const current = a.cycles.at(-1)
  const last = a.next.at(-1)
  if (!current || !last) return null
  let from: string | undefined
  // Past the projection too while the days stay fertile; dayInfo ends them.
  for (let date = current.start; date <= last.to || from; date = addDays(date, 1)) {
    const { chance } = dayInfo(a, date)
    if (chance === 'higher' || chance === 'possible') from ??= date
    else if (from) {
      const to = addDays(date, -1)
      if (to >= a.today) return { from, to }
      from = undefined
    }
  }
  return null
}
