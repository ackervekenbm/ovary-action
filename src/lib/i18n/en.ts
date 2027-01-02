// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

// Every English text, grouped by screen. Dates arrive already formatted.
// Health texts carry their source. They describe what is typical, never what was measured in the user.
import type { DayInfo } from '#lib/cycle/analyse.ts'
import type { Pattern } from '#lib/cycle/patterns.ts'
import type { BirthControl, Flow, Mood, PauseReason, Symptom } from '#lib/cycle/types.ts'

const rules = new Intl.PluralRules('en-GB')
const word = (n: number, one: string, other: string) => (rules.select(n) === 'one' ? one : other)
const days = (n: number) => `${n} ${word(n, 'day', 'days')}`
const cycles = (n: number) => `${n} ${word(n, 'cycle', 'cycles')}`
const periods = (n: number) => `${n} ${word(n, 'period', 'periods')}`
const span = (min: number, max: number) => (min === max ? days(min) : `${min} to ${days(max)}`)

const flow = {
  none: 'None',
  spotting: 'Spotting',
  light: 'Light',
  medium: 'Medium',
  heavy: 'Heavy',
} satisfies Record<Flow, string>

const moods = {
  calm: 'Calm',
  happy: 'Happy',
  irritable: 'Irritable',
  low: 'Low mood',
  anxious: 'Anxious',
  upAndDown: 'Up and down',
} satisfies Record<Mood, string>

const symptoms = {
  tired: 'Tired',
  bloating: 'Bloating',
  cramps: 'Cramps',
  headache: 'Headache',
  soreBreasts: 'Sore breasts',
  backPain: 'Back pain',
  spots: 'Spots',
  poorSleep: 'Poor sleep',
  bleedingAfterSex: 'Bleeding after sex',
} satisfies Record<Symptom, string>

const patternNames: Record<Pattern['what'], string> = { ...moods, ...symptoms, lowEnergy: 'Low energy' }

const patternSeen = ({ what, when, seen, of }: Pattern) => {
  const where = {
    before: `before ${seen} of ${periods(of)}`,
    period: `during ${seen} of ${periods(of)}`,
    fertile: `on the likeliest fertile days in ${seen} of ${cycles(of)}`,
  }[when]
  return `${patternNames[what]} ${where}`
}

type Phase = NonNullable<DayInfo['phase']>

// Libido: https://pubmed.ncbi.nlm.nih.gov/30148371/ and https://pubmed.ncbi.nlm.nih.gov/37037659/
const libido = 'Some people notice more sexual desire around ovulation; many notice no pattern.'
// Exercise: https://pubmed.ncbi.nlm.nih.gov/32661839/ and https://pubmed.ncbi.nlm.nih.gov/37033884/
const exercise = "Research hasn't shown a meaningful, predictable effect on performance. Go by how you feel."
// Energy: https://pmc.ncbi.nlm.nih.gov/articles/PMC12017372
const lowEnergy = 'Some people feel lower in energy just before or during their period.'
// Mood: https://pubmed.ncbi.nlm.nih.gov/23036262/ and https://www.nhs.uk/conditions/pre-menstrual-syndrome/
const moodBefore = "Some people notice mood changes in the days before their period; many don't."
const noTypical = 'No typical change. Your own entries say more.'
// https://www.acog.org/womens-health/faqs/heavy-menstrual-bleeding
const heavy = 'Get medical help the same day if you soak through a pad or tampon every hour for several hours.'
// https://www.nhs.uk/pregnancy/common-symptoms/vaginal-bleeding/
const pregnancyBleeding = 'If you are pregnant, contact your doctor or midwife straight away about any bleeding, even light.'

export const en = {
  common: {
    appName: 'Ovary Action',
    days,
    cycles,
    periods,
    save: 'Save',
    cancel: 'Cancel',
    done: 'Done',
    close: 'Close',
    back: 'Back',
    next: 'Next',
    skip: 'Skip',
    undo: 'Undo',
    edit: 'Edit',
    remove: 'Remove',
    today: 'Today',
    notContraception: 'An estimate, not contraception.',
  },

  nav: {
    label: 'Main',
    calendar: 'Calendar',
    insights: 'Insights',
    log: 'Log a day',
    doctor: 'Doctor',
    settings: 'Settings',
  },

  calendar: {
    // These three go under the big number.
    daysToPeriod: (n: number) => `${word(n, 'day', 'days')} to period`,
    daysLate: (n: number) => `${word(n, 'day', 'days')} late`,
    daysToFertile: (n: number) => `${word(n, 'day', 'days')} to fertile days`,
    anyDay: 'Period any day now',
    periodDay: (day: number) => `Period, day ${day}`,
    nextIn: (n: number) => `next one in ${days(n)}`,
    expected: (range: string) => `Expected ${range}`,
    expectedBy: (date: string) => `Expected by ${date}`,
    fromEstimate: 'from your estimate',
    fertileNow: 'Fertile days',
    fertileUntil: (date: string) => `until ${date}`,
    fertileUnknown: "Fertile days: can't estimate",
    showFertile: 'Show fertile days',
    showPeriod: 'Show days to period',
    logStart: 'Log period',
    logEnd: 'Last day is today',
    emptyTitle: 'No periods yet',
    emptyHint: 'Add a past period, or log one when it starts.',
    noPredictionTitle: 'No prediction yet',
    noPredictionHint: 'It needs at least one full cycle that can be counted. You can also enter your usual cycle length in Settings.',
    afterPauseHint: 'Predictions come back once your next period is logged.',
    pausedTitle: 'Predictions paused',
    // https://www.nhs.uk/pregnancy/trying-for-a-baby/doing-a-pregnancy-test/
    lateUnknown: "The app can't tell why.",
    lateTest: 'Most pregnancy tests work from the first day of a missed period, or 21 days after the last unprotected sex.',
    // With unprotected sex hidden, the same source without it.
    lateTestAny: 'Most pregnancy tests work from the first day of a missed period.',
    doubtfulStart: 'Please check when your last period started.',
    // Source above `pregnancyBleeding`.
    pregnancyBleeding,
    previousMonth: 'Previous month',
    nextMonth: 'Next month',
    legendButton: 'What the marks mean',
    legend: {
      logged: 'Period, logged',
      expected: 'Period, expected',
      possible: 'Your period may fall on these days too',
      fertilePast: 'Fertile days, estimated',
      fertileAhead: 'Fertile days, coming up',
      likeliest: 'Likeliest days',
      ovulation: 'Ovulation, estimated',
      today: 'Today',
      entry: 'You wrote something',
      sex: 'Unprotected sex',
    },
    cards: {
      cycleDay: 'Cycle day',
      chance: 'Chance of pregnancy',
      hormones: 'Hormones, typical',
      libido: 'Libido',
      mood: 'Mood, energy',
      late: 'Running late',
      editDay: 'Edit day',
      details: 'Details',
      // Sources: the long texts under `day`.
      hormonesShort: {
        period: 'Both low',
        after: 'Oestrogen rising',
        fertile: 'Rising to a peak',
        luteal: 'Progesterone high',
        late: 'Both falling',
        overdue: "Can't tell",
      } satisfies Record<Phase, string>,
      libidoFertile: 'Higher for some',
      libidoOther: 'Varies',
      moodDip: 'Can dip for some',
      moodOther: 'See your log',
    },
  },

  prompts: {
    periodEnd: (start: string) => `When did your period from ${start} end?`,
    pickEnd: 'Choose the last day',
    stillGoing: 'Still going',
    overlap: (start: string) => `The period from ${start} overlaps the one before it. Please check the dates.`,
    tooClose: (start: string) => `The period from ${start} began less than 15 days after the start of the one before. Are both right?`,
    bothRight: 'Both are right',
    fix: 'Change the dates',
    missedEntry: (start: string) => `There is a long gap before ${start}. Is a period missing?`,
    addMissing: 'Add the missing period',
    gapRight: 'The gap is right',
  },

  periodEditor: {
    add: 'Add a past period',
    edit: 'Edit period',
    all: 'All periods',
    firstDay: 'First day',
    lastDay: 'Last day',
    noEnd: 'No end date yet',
    removeAsk: 'Remove this period?',
    startTaken: 'There is already a period starting that day.',
    endBeforeStart: "The last day can't be before the first.",
    inFuture: "A date can't be in the future.",
  },

  // Chance: https://www.nhs.uk/conditions/periods/fertility-in-the-menstrual-cycle/
  chance: {
    level: {
      higher: 'Higher',
      possible: 'Possible',
      lower: 'Lower, not zero',
      unknown: "Can't estimate",
    } satisfies Record<DayInfo['chance'], string>,
    explain: {
      higher: 'Around the estimated day of ovulation.',
      possible: 'Within the wider estimate of fertile days.',
      lower: 'Outside the estimated fertile days, but not zero.',
    },
    why: {
      fewCycles: 'This needs at least 3 full cycles.',
      late: 'Your period is later than expected.',
      irregular: 'Your cycles vary too much to say more for this day.',
      emergencyPill: 'The emergency pill can shift this cycle.',
      // https://www.nhs.uk/contraception/methods-of-contraception/combined-pill/what-is-it/
      hormonal: 'Hormonal birth control can change ovulation, so this can’t be estimated.',
      startShifts: 'A coming period can start earlier or later, so this day may be fertile.',
      paused: 'Predictions are paused.',
      other: 'There is not enough to go on for this day.',
    },
    // 10 to 16 days before a period: https://www.nhs.uk/conditions/periods/fertility-in-the-menstrual-cycle/
    ovulation: (from: string, to: string) =>
      `Ovulation is estimated around this day. It can fall anywhere from ${from} to ${to}.`,
    fromDates: 'Estimated from dates only. Not contraception.',
  },

  day: {
    // The page title: browsers keep titles in their history, so it names no date.
    title: 'Day',
    calendar: 'Calendar',
    cycleDay: (day: number) => `Day ${day}`,
    aboutDay: (day: number) => `About day ${day}`,
    periodPossible: 'Your period is possible',
    // https://www.msdmanuals.com/professional/gynecology-and-obstetrics/female-reproductive-endocrinology/female-reproductive-endocrinology
    phase: {
      period: 'Period',
      after: 'Between period and fertile days',
      fertile: 'Fertile days, estimated',
      luteal: 'After the fertile days',
      late: 'Days before the period',
      overdue: 'Later than expected',
    } satisfies Record<Phase, string>,
    hormonesTitle: 'Hormones, typical for these days',
    hormones: {
      period: 'Oestrogen and progesterone are typically low.',
      after: 'Oestrogen is typically rising. Progesterone stays low.',
      fertile: 'Oestrogen typically rises to a peak, then LH surges and an egg is released.',
      luteal: 'Progesterone is typically high and oestrogen is raised again.',
      late: 'If there is no pregnancy, oestrogen and progesterone are both typically falling.',
      overdue: "Your period is later than estimated, so this day can't be matched to a typical pattern.",
    } satisfies Record<Phase, string>,
    notMeasured: 'Typical, not measured in you.',
    noPhase: 'This day can’t be placed in a cycle well enough to show a typical pattern.',
    noPhasePaused: 'No typical patterns are shown while predictions are paused.',
    noPhaseHormonal: 'Typical patterns aren’t shown with hormonal birth control.',
    hiddenFertile: 'Typical patterns are hidden because fertile days are turned off.',
    chart: {
      label: 'Typical oestrogen and progesterone over a cycle, with this day marked',
      oestrogen: 'Oestrogen',
      progesterone: 'Progesterone',
      dayOne: 'Day 1',
      fertile: 'Fertile days',
      today: 'Today',
      thisDay: 'This day',
    },
    noticeTitle: 'What some people notice',
    libidoTitle: 'Libido',
    exerciseTitle: 'Exercise',
    moodTitle: 'Mood and energy',
    libido,
    exercise,
    mood: {
      period: lowEnergy,
      after: noTypical,
      fertile: noTypical,
      luteal: noTypical,
      late: `${moodBefore} ${lowEnergy}`,
      overdue: 'Your own entries say more than a typical pattern here.',
    } satisfies Record<Phase, string>,
    ownTitle: 'From your own entries',
    noPattern: 'No pattern on these days so far.',
    entriesTitle: 'Logged on this day',
    nothingLogged: 'Nothing logged.',
    sexNotOnCalendar: 'Shown here, not on the calendar.',
  },

  log: {
    periodTitle: 'Period',
    dayOfPeriod: (day: number) => `Day ${day} of your period`,
    cycleDay: (day: number) => `Cycle day ${day}`,
    startedToday: 'Started today',
    startOffer: 'Did your period start on this day?',
    periodStarted: 'Period started',
    notPeriod: 'No, not a period',
    flowTitle: 'Bleeding',
    flow,
    moodTitle: 'Mood',
    moods,
    energyTitle: 'Energy',
    energy: { 1: 'Drained', 2: 'Low', 3: 'Okay', 4: 'Good', 5: 'High' },
    symptomsTitle: 'Pain and symptoms',
    symptoms,
    // https://www.nhs.uk/symptoms/vaginal-bleeding-between-periods-or-after-sex/
    afterSexAdvice: 'Bleeding after sex is always worth having checked by a doctor.',
    painStoppedMe: 'Pain stopped my usual activities',
    sex: 'Unprotected sex',
    // https://www.nhs.uk/conditions/contraception/emergency-contraception/
    emergencyInfo: 'Emergency contraception has to be used within 3 to 5 days after sex. The sooner, the better.',
    emergencyPill: 'Took the emergency pill',
    // https://www.sexualhealthsheffield.nhs.uk/wp-content/uploads/2019/06/FPA-Guide-to-emergency-contraception-1009.pdf
    emergencyAfter:
      'Your next period may come early or late. Take a pregnancy test if it is about a week late. See a doctor if it is more than 7 days late or unusually light or short, or if you get sudden pain low in your tummy.',
    notes: 'Notes',
    saved: 'Saved',
    savedHint: 'Saved on this phone as you go. Works offline.',
    future: "Days that haven't happened yet can't be logged.",
    leaveUnsaved: 'This is not saved. Leave anyway and lose it?',
    leave: 'Leave without saving',
    stay: 'Stay here',
  },

  insights: {
    headline: {
      tooFew: 'Not enough cycles yet',
      regular: 'Your cycle is regular',
      regularSoFar: 'Your cycle is regular so far',
      irregular: 'Your cycle is irregular',
      irregularSoFar: 'Your cycle is irregular so far',
      longer: 'Regular, but longer than typical',
      shorter: 'Regular, but shorter than typical',
      unlabelled: 'Your cycles',
    },
    needThree: (have: number) => `A label needs 3 full cycles. So far: ${have}.`,
    lengths: (n: number, min: number, max: number) => `Cycles counted: ${n}. Length: ${span(min, max)}.`,
    // https://pmc.ncbi.nlm.nih.gov/articles/PMC10952771/
    spread: (diff: number, limit: number) =>
      `The shortest and longest differ by ${days(diff)}; up to ${limit} counts as regular.`,
    atYourAge: 'That limit is the one for your age.',
    noAgreedLimit: 'Under 18 and over 45 there is no agreed limit, so you see the numbers without a label.',
    causedBy: (shortStart: string, short: number, longStart: string, long: number) =>
      `The difference comes from the cycle that began ${shortStart} (${days(short)}) and the one that began ${longStart} (${days(long)}).`,
    unusual: 'Cycles shorter than 21 or longer than 35 days are worth mentioning to your doctor.',
    provisional: (n: number) => `Based on ${cycles(n)}. That is a short history, so this can still change.`,
    paused: 'Predictions are paused. Your history stays here.',
    chartLabel: 'Your cycles, one line each',
    chartHint: 'One dot is one day; large dots are your period. On the right: cycle length in days.',
    running: 'now',
    notCounted: 'not counted',
    periodIs: (what: string) => `period: ${what}`,
    periodOf: (n: number) => `period: ${days(n)}`,
    recentOnly:
      'These figures use the last 6 months, or if that leaves fewer than 3, the latest 6 cycles. Nothing older than 12 months.',
    // Source above `heavy`.
    heavy,
    cycleOf: (n: number) => `cycle: ${days(n)}`,
    runningDay: (day: number) => `still running, day ${day}`,
    latestShown: (shown: number, total: number) => `The chart shows the latest ${shown} of ${total} cycles.`,
    typicalValue: days,
    typicalCycle: 'typical cycle (median)',
    periodLength: 'period length',
    periodValue: span,
    periodUsual: (n: number) => `Usually ${days(n)}.`,
    // https://www.nhs.uk/conditions/irregular-periods/
    prolonged: 'Some periods lasted more than 7 days. Mention this to your doctor.',
    patternsTitle: 'From your own entries',
    noPatterns: 'No pattern so far. It takes entries from at least 3 cycles.',
    pattern: (p: Pattern) => `${patternSeen(p)} you logged.`,
    causesTitle: 'What can make cycles irregular?',
    // https://www.nhs.uk/conditions/irregular-periods/ and https://www.nhs.uk/conditions/missed-or-late-periods/
    causes:
      'Common reasons include puberty, the years before menopause, pregnancy, breastfeeding, hormonal birth control, a big change in weight, stress, too much exercise, thyroid problems, PCOS (now also called PMOS) and natural variation. The app can’t tell which one applies.',
    doctorTitle: 'When to see a doctor',
    // https://www.nhs.uk/conditions/irregular-periods/ https://www.nhs.uk/conditions/heavy-periods/
    // https://www.nhs.uk/conditions/period-pain/ https://www.nhs.uk/conditions/pre-menstrual-syndrome/
    doctor: [
      'See your doctor if your periods are irregular, or come less than 21 or more than 35 days apart, if a period lasts more than 7 days, or if you miss three in a row.',
      'Also if bleeding is very heavy (a new pad or tampon every 1 to 2 hours, or clots bigger than about 2.5 cm), or you bleed between periods or after sex.',
      'The same goes if pain or mood changes get in the way of daily life, or periods become more painful, heavier or irregular.',
      'Also if irregular or missed periods come with weight gain, tiredness, more facial hair, oily or dry skin, or trouble getting pregnant.',
    ].join(' '),
    // https://www.nhs.uk/symptoms/vaginal-bleeding-between-periods-or-after-sex/
    // https://www.chelwest.nhs.uk/your-visit/patient-leaflets/womens-services/medical-management-of-miscarriage
    urgent: [
      'Get medical help the same day if pain is severe or worse than usual and painkillers don’t help, or if you have missed a period and have unusual bleeding and tummy pain.',
      heavy,
      pregnancyBleeding,
      'Call 112 if bleeding is very heavy and you feel faint, dizzy or unwell, or if you are pregnant and bleeding with severe pain, shoulder pain, faintness, dizziness or heavy flow.',
    ].join(' '),
    toDoctor: 'Summary for a doctor',
  },

  // What goes in the summary: https://pmc.ncbi.nlm.nih.gov/articles/PMC10952771/
  doctor: {
    table: 'Periods and cycles',
    title: 'Summary for a doctor',
    threeMonths: '3 months',
    sixMonths: '6 months',
    oneYear: '1 year',
    ownDates: 'Own dates',
    range: 'Dates',
    badDates: {
      missing: 'Choose both dates.',
      future: "The last date can't be after today.",
      order: "The first date can't be after the last one.",
    },
    from: 'From',
    to: 'To',
    includeNotes: 'Include notes',
    includeSex: 'Include unprotected sex and the emergency pill',
    sexLeftOut: 'Unprotected sex and emergency pill: not included',
    moodLeftOut: 'Mood and energy by day: not included',
    notesLeftOut: 'Notes: not included',
    print: 'Save as PDF',
    paperTitle: 'Menstrual cycle summary',
    age: 'Age',
    lastPeriod: 'First day of last period',
    colStart: 'Period started',
    colBleeding: 'Bleeding',
    colCycle: 'Cycle length',
    colFlow: 'Heaviest flow',
    ongoing: 'ongoing',
    noEnd: 'no end date',
    lastBleeding: (date: string) => `bleeding logged up to ${date}`,
    stillGoingOn: (date: string) => `still going on ${date}`,
    notComplete: (date: string) => `not complete by ${date}`,
    uncertain: (date: string, before: string) => `${date} (uncertain; the one before began ${before})`,
    earlier: (date: string, bleeding: string, flow: string) =>
      `A period that began ${date} was still going on the first date (${bleeding}, heaviest flow: ${flow}).`,
    rowsNote: 'Bleeding and heaviest flow are for the whole period, also after the last date.',
    notLogged: 'not logged',
    notCountedNote:
      'Cycles that are not counted, for example because of a doubtful start date, a possibly missing entry or a pause, are left out of the shortest, median, longest and regularity.',
    noPatterns: 'none found (needs entries from at least 3 cycles)',
    atLeast: (n: number) => `at least ${days(n)}`,
    spread: (diff: number) => `shortest and longest differ by ${days(diff)}`,
    limit: (limit: number) => `limit ${days(limit)}`,
    counts: (counted: number, leftOut: number) => `cycles counted: ${counted}, left out: ${leftOut}`,
    longRange: 'no label, as regularity is judged over 6 months',
    noPeriods: 'No period start logged in these dates.',
    asOf: (date: string) => `As of ${date}`,
    ageValue: (age: number, born: number) => `${age - 1} or ${age} (born ${born})`,
    birthControlNow: 'Birth control (current setting)',
    noneNote: '“None logged” means nothing was entered, not that it did not happen.',
    dayRunning: (day: number) => `day ${day}`,
    cycleLength: 'Cycle length',
    lengthSummary: (min: number, median: number, max: number) =>
      `shortest ${min}, median ${median}, longest ${days(max)}`,
    noFullCycle: 'no complete cycle',
    regularity: 'Regularity',
    regular: 'regular',
    irregular: 'irregular',
    regularSoFar: 'regular so far',
    irregularSoFar: 'irregular so far',
    regularityTooFew: 'not enough cycles to judge',
    regularityUnlabelled: 'no label at this age',
    patternsTitle: 'Repeated in logged entries',
    pattern: (p: Pattern) => `${patternSeen(p)} with entries.`,
    between: 'Bleeding outside logged periods',
    afterSex: 'Bleeding after sex',
    symptoms: 'Pain and symptoms',
    symptomCount: (name: string, n: number) => `${name}: ${days(n)}`,
    painStopped: 'Pain stopped usual activities',
    pauses: 'Pregnancy, hormonal birth control and other pauses (dates set in the app)',
    pauseSpan: (reason: string, from: string, to: string) => `${reason}: ${from} to ${to}`,
    pauseOpen: (reason: string, from: string) => `${reason}: since ${from}`,
    emergencyPill: 'Emergency pill',
    sex: 'Unprotected sex',
    notes: 'Notes',
    noneLogged: 'none logged',
    footer: 'Logged by the patient. Contains no predictions.',
  },

  // The one quiet notice on the calendar, and what is said on opening.
  notice: {
    openDay: 'Open that day',
    futureEntry:
      'This day is after today, yet it has an entry. First check the date on this phone: if that date is wrong, the entry is right, so keep it.',
    removeAsk: 'Remove this entry?',
    removed: 'Entry removed.',
    code: 'Please check that you have your recovery code.',
    future: (date: string) => `An entry is dated after today. Please correct ${date}.`,
    open: 'Open backup',
    removeFuture: 'Remove this entry',
  },

  settings: {
    title: 'Settings',
    predictions: 'Predictions',
    pause: 'Pause predictions',
    pauseHint: 'Birth control, pregnancy, other',
    birthYear: 'Birth year',
    birthYearHint: 'Only used to judge regularity',
    birthYearBad: 'Enter a year, for example 1996.',
    typicalCycle: 'Usual cycle length',
    typicalCycleHint: 'In days. Used only until there is a full cycle.',
    typicalCycleBad: 'Enter a number from 15 to 90.',
    notSet: 'Not set',
    showFertile: 'Show fertile days',
    calendar: 'Calendar',
    weekStart: 'Week starts on',
    sunday: 'Sunday',
    monday: 'Monday',
    showPossible: 'Show days your period may also fall on',
    showSex: 'Show unprotected sex',
    appearance: 'Appearance',
    language: 'Language',
    english: 'English',
    polish: 'Polski',
    theme: 'Theme',
    followSeasons: 'Follow the seasons',
    data: 'Your data',
    backup: 'Backup',
    recoveryCode: 'Recovery code',
    import: 'Import past dates',
    importHint: 'From a file',
    export: 'Export everything',
    exportHint: 'Readable file',
    delete: 'Delete everything',
    deleteHint: 'Phone and backups',
    about: 'About',
    footer: 'Your entries stay on this phone. Backups are locked with your recovery code.',
    birthControlTitle: 'Birth control',
    birthControl: {
      none: 'None',
      hormonal: 'Hormonal',
      copperIud: 'Copper coil (IUD)',
      condoms: 'Condoms',
      other: 'Other',
    } satisfies Record<BirthControl, string>,
  },

  pause: {
    keeps: 'Cycles from before the pause still count.',
    add: 'Add a pause',
    none: 'No pauses.',
    noEnd: 'No last day yet',
    removeAsk: 'Remove this pause?',
    fromToday: 'First day of the pause',
    problem: {
      missing: 'Choose the first day.',
      year: 'That entry doesn’t look right. Check the dates.',
      future: "The first day can't be in the future.",
      order: "The last day can't be before the first.",
      overlap: 'This overlaps another pause. Change that one, or choose other dates.',
    },
    reason: 'Reason',
    reasons: {
      hormonal: 'Hormonal birth control',
      pregnancy: 'Pregnancy',
      afterBirth: 'After birth',
      breastfeeding: 'Breastfeeding',
      miscarriage: 'After a miscarriage',
      none: 'No reason given',
    } satisfies Record<PauseReason, string>,
    from: 'From',
    to: 'Last paused day',
    explain: 'No predictions, late counter or hormone texts. You can keep logging.',
    restarts: 'Cycles from before the pause stay visible but no longer count. Fertile days come back after 3 new cycles.',
    start: 'Pause',
    end: 'End the pause',
    offer: 'Hormonal birth control can change bleeding and ovulation. Pause predictions?',
    askPast: 'When did the hormonal birth control start? The time from then until now is then saved as a pause.',
    fromFirstPeriod: (date: string) => `I don’t know: from my first logged period, ${date}`,
    fromLastPause: (date: string) => `I don’t know: from the day after my last pause, ${date}`,
    notNow: 'Not now',
  },

  start: {
    step: (n: number) => `Step ${n} of 3`,
    welcome: 'Your cycle, kept on your phone.',
    chooseLanguage: 'Choose your language',
    // As the phone's menus say it; shown in the phone's language.
    menuShare: 'Share',
    menuRow: 'Add to Home Screen',
    homeTitle: 'Add it to your home screen',
    homeWhy: 'Do this first: the app on your home screen keeps its own data, apart from this page.',
    homeShare: (share: string) => `Tap “${share}”`,
    homeShareHint: 'If you don’t see it, tap “…” first.',
    homeAdd: (add: string) => `Choose “${add}”`,
    homeOpen: 'Open Ovary Action from its new icon',
    homeOpenHint: 'It asks for your language once more, then you continue there.',
    safariTitle: 'Open this page in Safari',
    safariWhy: 'From there you can add the app to your home screen. Copy the address and paste it in Safari.',
    copyAddress: 'Copy the address',
    selectAddress: 'Select the address and copy it.',
    howTitle: 'How do you want to begin?',
    fresh: 'Start new',
    freshHint: 'Three short steps, then your calendar.',
    restore: 'Restore with a recovery code',
    restoreHint: 'Your entries come back from the home server or a saved file.',
    restoreTitle: 'Restore your entries',
    restoreLead: 'Type or paste your recovery code. Capitals and dashes don’t matter.',
    themeTitle: 'Choose your theme',
    themeLead: 'You can change it any time in Settings.',
    seasonNow: (theme: string) => `Now: ${theme}`,
    withSeasons: 'changes with the seasons',
    pastTitle: 'Your past periods',
    pastLead: 'Add the ones you remember. You can also do this later, from the calendar.',
    pastEnough: 'Two are enough to estimate the next one. Four also show your estimated fertile days.',
    two: 'Two periods',
    twoHint: 'are enough to estimate the next one.',
    four: 'Four periods',
    fourHint: 'also show your estimated fertile days.',
    another: 'Add another',
    importFile: 'Import from a file',
    added: (n: number) => `${n} past ${n === 1 ? 'period' : 'periods'} added`,
    doneTitle: 'You’re all set',
    doneTheme: (theme: string) => `Theme: ${theme}`,
    doneCode: 'Recovery code checked',
    finish: 'Open the calendar',
  },

  backup: {
    readFailed: "The newer backup couldn't be read, so its contents can't be shown.",
    otherChoice: 'Another choice',
    keepBlind:
      'Keeping this phone saves what is on it as the newest backup, without your having seen the other one. The other stays among the older versions for a while.',
    thisPhone: 'On this phone',
    newer: (when: string) => `In the newer backup, saved ${when}`,
    choice:
      'The two differ. Keeping this phone saves it as the newest backup; the other stays among the older versions for a while. Restoring replaces what is on this phone, and you can undo that.',
    title: 'Backup',
    explain:
      'Once a day, when your home server can be reached, a locked copy is saved there. Only your recovery code opens it. 30 daily and 24 monthly versions are kept.',
    checked: (when: string) => `Checked ${when}`,
    never: 'Not backed up yet',
    now: 'Back up now',
    working: 'Backing up…',
    result: {
      done: 'Backup saved and checked.',
      notNeeded: 'The backup is already up to date.',
      unreachable: "Your home server can't be reached. Try again at home.",
      conflict: 'There is a newer backup from another phone. Choose which one to keep.',
      failed: 'The backup failed. Your entries are still on this phone.',
    },
    keepPhone: 'Keep what is on this phone',
    takeBackup: 'Restore the newer backup',
    old: (n: number) => `No backup for ${days(n)}.`,
    list: (n: number) => `Backups on your home server: ${n}`,
    listAll: 'Show all',
    listFewer: 'Show fewer',
    listFailed: "The list of backups can't be loaded right now.",
    saveFile: 'Save the locked file elsewhere',
  },

  recovery: {
    shown: 'The recovery code is now shown.',
    check: 'Check',
    checking: 'Checking…',
    checkFailed: "That couldn't be saved. Try again.",
    copyFailed: 'Select the code and copy it, or write it down.',
    newCodeAsk: 'Yes, make a new code',
    newCodeDone: 'New code made. Keep it, then type it back.',
    making: 'Making a new code…',
    title: 'Recovery code',
    explain: 'It opens your backup if you lose this phone. Keep it somewhere else: in a password manager or on paper.',
    lost: 'If you lose both the phone and the code, nobody can bring your data back.',
    show: 'Show the code',
    copy: 'Copy',
    copied: 'Copied',
    saved: 'I have it saved',
    typeBack: 'Type the code to check you have it',
    typeHint: 'Or paste it from where you keep it. Capitals and dashes don’t matter.',
    mismatch: "That doesn't match. Check it and try again.",
    confirmed: 'Saved',
    notConfirmed: 'Not checked yet',
    offline: "Your home server can't be reached right now. Carry on; the app will remind you.",
    newCode: 'Make a new code',
    newCodeHint: 'This makes a new set of backups. The old one is removed once you have typed the new code back.',
  },

  restore: {
    server: 'The home server answered with an error. Try again later.',
    codeNotStored:
      'Your entries were restored, but the recovery code could not be stored on this phone, so check your recovery code.',
    failed: "Restoring didn't work. Nothing on this phone was changed.",
    undone: 'Undone. What was there before is back.',
    title: 'Restore',
    code: 'Recovery code',
    find: 'Find backups',
    working: 'Looking…',
    chooseVersion: 'Choose a backup',
    chooseFile: 'Use a saved backup file',
    preview: (n: number, entries: number) => `${periods(n)}, ${days(entries)} with entries.`,
    range: (from: string, to: string) => `From ${from} to ${to}.`,
    replaces: 'This replaces what is on this phone. You can undo it.',
    confirm: 'Restore',
    restored: 'Restored.',
    undo: 'Undo restore',
    badCode: 'This is not a complete code. It has 25 letters and digits, never the letter U.',
    wrongCode: "This code doesn't open that file. Check the code. If it is right, the file is damaged.",
    damaged: 'This backup is damaged and can’t be read.',
    notFound: 'No backup was found for this code. Check the code for typing mistakes.',
    newer: 'This backup comes from a newer version of the app. Update the app first.',
    future: 'This backup has dates after today. Check the date on this phone.',
  },

  import: {
    tooMany: 'This file has too many lines.',
    datesRight: 'These dates are right, import it',
    toAdd: 'Periods to be added',
    daysLeftOut: (n: number) => `Day entries in this file are not imported: ${n}.`,
    example: 'Two lines of an example file:',
    exampleFile: 'start;end\n2026-09-02;2026-09-07',
    more: 'More about the file',
    columns: (start: string, end: string) =>
      `Dates as 2026-12-31, 31/12/2026 or 31.12.2026. Column names that are recognised, for the start: ${start}. For the end: ${end}. Without them, the first column is the start and the second the end.`,
    tooBig: 'This file is too big.',
    undone: 'Import undone.',
    title: 'Import past dates',
    explain: 'Choose a CSV file with a start date and an end date on each line. You see everything before it is saved.',
    choose: 'Choose a file',
    dateOrder: 'Some dates can be read two ways. Which comes first?',
    dayFirst: 'Day, then month',
    monthFirst: 'Month, then day',
    found: (n: number) => `Found: ${periods(n)}.`,
    nothing: 'No periods were found in this file.',
    unreadable: "This file can't be read.",
    problemsTitle: 'Lines with a problem',
    problem: (line: number, reason: string) => `Line ${line}: ${reason}`,
    reasons: {
      date: "the date can't be read",
      order: 'it ends before it starts',
      future: 'the date is in the future',
      overlap: 'it overlaps another period',
      duplicate: 'this period is already there',
      long: 'it would last more than 14 days; check the dates',
      quote: 'a quotation mark is not closed properly',
    },
    skipLines: 'Leave these lines out',
    confirm: (n: number) => `Import ${periods(n)}`,
    imported: (n: number) => `Imported: ${periods(n)}.`,
  },

  export: {
    title: 'Export everything',
    warning: 'These files are not encrypted. Anyone who has them can read them.',
    json: 'Everything (JSON)',
    csv: 'For a spreadsheet (CSV)',
  },

  delete: {
    copies: 'Files you exported or saved, and a code you copied, stay where you put them.',
    failed: "This phone couldn't be wiped. Try again.",
    startAgain: 'Start again',
    title: 'Delete everything',
    explain:
      'This wipes this phone, then removes your backups. If your home server can’t be reached, they are removed the next time you open the app at home, so don’t remove the app before that. It can’t be undone.',
    // What is typed to confirm.
    word: 'DELETE',
    type: (word: string) => `Type ${word} to confirm`,
    confirm: 'Delete everything',
    working: 'Deleting…',
    done: 'Everything is deleted.',
    offline:
      'This phone is wiped. The locked backups still exist; they will be removed the next time you open the app at home.',
    finished: 'The old backups are now removed.',
    serverCopies: 'Encrypted copies may stay in the home server’s own backups until those expire.',
    // Apple documents neither way whether its backups hold a home screen app's data.
    phoneCopies:
      'Your phone’s own backups (iCloud or a computer) may hold a copy of the app’s data. The app can’t see or remove it.',
    encryption: 'If you turn on Apple’s Advanced Data Protection, iCloud backups are encrypted end to end.',
  },

  about: {
    development: 'Development build',
    serverSees:
      "The server can't read your backups. It can see when the app is opened at home, and roughly how much data there is.",
    title: 'About',
    build: 'Build',
    source: 'Source',
    feedback: 'Feedback',
    report: 'Report an issue',
    reportPublic: 'Reports on GitHub are public. Leave out your dates, notes and screenshots of your entries.',
    madeBy: 'Made by',
    licence: 'Licence',
    notMedical: 'Not a medical device and not contraception. Predictions are estimates from dates.',
    limit:
      'The app is sent to your phone by your home server. Whoever controls that server could send a version that reads your data.',
    healthSources: 'Health texts are based on the NHS, FIGO and published research.',
  },

  update: {
    ready: 'A new version is ready.',
    now: 'Update',
    later: 'Later',
    failed: 'The update didn’t work. Try again.',
    noCopy: 'A copy of your entries couldn’t be saved first. Updating doesn’t change your entries.',
    anyway: 'Update anyway',
  },

  errors: {
    cantOpen: 'Can’t open your entries',
    notSaved: 'Not saved. What you typed is still here; try again.',
    storageFull: "The phone's storage may be full.",
    loadFailed: "Your entries can't be opened right now. Close the app and open it again.",
    restoreInstead: 'If that keeps happening, you can restore a backup here. Don’t delete the app: that deletes what is on this phone.',
    newerData: 'These entries were saved by a newer version of the app. Update the app to open them.',
    invalid: 'That entry doesn’t look right. Check the dates.',
    retry: 'Try again',
    notFound: 'Page not found',
    insecure:
      'Backups and offline use can’t work at this address: it needs https. Set that up before you enter anything here, as entries stay with the address.',
  },
}

export type Messages = typeof en
