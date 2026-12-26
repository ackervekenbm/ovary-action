<!-- Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
     SPDX-License-Identifier: AGPL-3.0-or-later -->

<!-- The details of `app.selected`: what is typical for such a day, and apart from it what was logged. -->
<script lang="ts">
  import { goto } from '$app/navigation'
  import { resolve } from '$app/paths'
  import { shownDay, whyUnknown } from '#lib/calendar.ts'
  import ChanceMeter from '#lib/components/ChanceMeter.svelte'
  import HormoneChart from '#lib/components/HormoneChart.svelte'
  import { inPause } from '#lib/cycle/analyse.ts'
  import { addDays } from '#lib/cycle/dates.ts'
  import { patterns, patternsFor } from '#lib/cycle/patterns.ts'
  import { app } from '#lib/data/store.svelte.ts'
  import { fmtDate, language, m } from '#lib/i18n/index.svelte.ts'
  import { curvePosition, fertileBand } from '#lib/hormones.ts'
  import { loggedRows } from '#lib/logged.ts'
  import { once } from '#lib/press.ts'

  const date = $derived(app.selected)
  const a = $derived(app.analysis)
  const info = $derived(shownDay(a, app.doc, date))
  const show = $derived(app.doc.settings.showFertile)
  // `shownDay` leaves only the phases that say nothing about fertile days, when those are off.
  const phase = $derived(info.phase)
  const noTypical = $derived(
    inPause(a.pauses, date)
      ? m.day.noPhasePaused
      : a.hormonal && a.cycles[0] && date >= a.cycles[0].start
        ? m.day.noPhaseHormonal
        : info.cycleDay && !show
          ? m.day.hiddenFertile
          : m.day.noPhase,
  )

  const position = $derived(curvePosition(info, a))
  const fertile = $derived(fertileBand(info))
  // The fertile days begin 8 days before the first day ovulation can fall on: 7 for sperm, one to be careful.
  const ovulation = $derived.by(() => {
    const { fertileDays: days, cycleDay } = info
    if (!info.ovulation || !days) return ''
    const on = (day: number) => fmtDate(addDays(date, day - cycleDay!), 'dayMonth')
    return m.chance.ovulation(on(Math.max(days.from + 8, 1)), on(days.to))
  })
  const own = $derived(phase && phase !== 'overdue' ? patternsFor(patterns(app.doc, a), info) : null)

  const about = $derived(
    [
      info.phase
        ? m.day.phase[info.phase]
        : info.period === 'logged' || info.period === 'expected'
          ? m.calendar.legend[info.period]
          : '',
      info.period === 'possible' ? m.day.periodPossible : '',
    ].filter(Boolean),
  )

  const entry = $derived(app.doc.days[date])
  const logged = $derived(loggedRows(entry, app.doc.settings.showSex))

  const title = $derived(fmtDate(date, date.slice(0, 4) === app.today.slice(0, 4) ? 'weekdayDayMonth' : 'full'))

  // Ignored just after "Done" on the log, like the second tap on any button.
  function editLog(event: MouseEvent) {
    event.preventDefault()
    void once(async () => {
      await goto(resolve('/log'))
      return false
    })
  }
</script>

<svelte:head><title>{m.day.title} · {m.common.appName}</title></svelte:head>

<nav>
  <a href={resolve('/')}>← {m.day.calendar}</a>
  {#if date <= app.today}<a class="edit" href={resolve('/log')} onclick={editLog}>{m.calendar.cards.editDay}</a>{/if}
</nav>

<h1>{title}</h1>
{#if info.cycleDay}
  <p>
    <strong>{info.estimatedDay ? m.day.aboutDay(info.cycleDay) : m.day.cycleDay(info.cycleDay)}.</strong>
    {#each about as text (text)}{text}. {/each}
  </p>
{/if}

{#if show && a.cycles.length}
  <section class="chance">
    <ChanceMeter chance={info.chance} />
    <div>
      <h2>{m.calendar.cards.chance}: {m.chance.level[info.chance].toLocaleLowerCase(language())}</h2>
      <p>
        {info.chance === 'unknown' ? m.chance.why[whyUnknown(a, date, app.doc.settings.showSex)] : m.chance.explain[info.chance]}
        {ovulation}
        {m.chance.fromDates}
      </p>
    </div>
  </section>
{/if}

{#if phase}
  <section>
    <h2>{m.day.hormonesTitle}</h2>
    <p>{m.day.hormones[phase]} {phase === 'overdue' ? '' : m.day.notMeasured}</p>
    {#if position !== null}
      <HormoneChart {position} {fertile} dayLabel={date === app.today ? m.day.chart.today : m.day.chart.thisDay} />
    {/if}
  </section>

  <section>
    <h2>{m.day.noticeTitle}</h2>
    <dl>
      <div><dt>{m.day.libidoTitle}</dt><dd>{m.day.libido}</dd></div>
      <div><dt>{m.day.exerciseTitle}</dt><dd>{m.day.exercise}</dd></div>
      <div><dt>{m.day.moodTitle}</dt><dd>{m.day.mood[phase]}</dd></div>
    </dl>
  </section>
{:else}
  <section><p>{noTypical}</p></section>
{/if}

{#if own}
  <section class="own">
    <h2>{m.day.ownTitle}</h2>
    {#each own as p (p.what)}
      <p>{m.insights.pattern(p)}</p>
    {:else}
      <p>{m.day.noPattern}</p>
    {/each}
  </section>
{/if}

{#if date <= app.today}
  <section class="own">
    <h2>{m.day.entriesTitle}</h2>
    {#if logged.length}
      <dl>
        {#each logged as [label, value] (label)}
          <div>
            <dt>{label}</dt>
            {#if value}<dd>{value}</dd>{/if}
          </div>
        {/each}
      </dl>
    {:else}
      <p>{m.day.nothingLogged}</p>
    {/if}
  </section>
{/if}

<style>
  nav {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    gap: 0 1rem;
  }
  a {
    display: inline-flex;
    align-items: center;
    min-height: 2.75rem;
    color: inherit;
    font-weight: 600;
    text-decoration: none;
  }
  .edit {
    color: var(--accent);
    font-weight: 650;
  }
  h1 {
    margin-top: 0.25rem;
    /* Larger text must not break a word in two. */
    font-size: min(2rem, 10vw);
  }
  h1::first-letter {
    text-transform: uppercase;
  }
  p {
    margin: 0.375rem 0 0;
  }
  section {
    margin-top: 1rem;
  }
  .chance {
    display: flex;
    align-items: center;
    gap: 0.875rem;
    padding: 0.75rem 0;
    border-block: 1px solid var(--line);
  }
  .chance h2 {
    font-size: 1rem;
  }
  dl {
    margin: 0.25rem 0 0;
  }
  dl div {
    display: flex;
    flex-wrap: wrap;
    gap: 0.25rem 0.75rem;
    padding: 0.5rem 0;
    border-bottom: 1px solid var(--line);
  }
  dt {
    flex: 0 0 6.5rem;
    max-width: 100%;
    font-weight: 650;
  }
  dd {
    flex: 1 1 9rem;
    min-width: 0;
    margin: 0;
    white-space: pre-wrap;
  }
  /* The user's own words and patterns, set apart from what is typical. */
  .own {
    padding: 0.875rem 1rem;
    border-radius: 1rem;
    background: var(--soft);
  }
  .own dl div:last-child {
    border: 0;
  }
</style>
