<!-- Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
     SPDX-License-Identifier: AGPL-3.0-or-later -->

<!-- The details of `app.selected`: what is typical for such a day, and apart from it what she logged. -->
<script lang="ts">
  import { resolve } from '$app/paths'
  import { shownDay, whyUnknown } from '#lib/calendar.ts'
  import ChanceMeter from '#lib/components/ChanceMeter.svelte'
  import HormoneChart from '#lib/components/HormoneChart.svelte'
  import { patterns, patternsFor } from '#lib/cycle/patterns.ts'
  import { app } from '#lib/data/store.svelte.ts'
  import { fmtDate, language, m } from '#lib/i18n/index.svelte.ts'
  import { curvePosition, dayPosition } from '#lib/hormones.ts'

  const date = $derived(app.selected)
  const a = $derived(app.analysis)
  const info = $derived(shownDay(a, app.doc, date))
  const show = $derived(app.doc.settings.showFertile)
  // With fertile days off nothing typical shows, so no day can be told from another.
  const phase = $derived(show ? info.phase : null)
  const paused = $derived(a.pauses.some((p) => p.from <= date && (!p.to || date <= p.to)))
  const noTypical = $derived(
    paused ? m.day.noPhasePaused : info.cycleDay && !show ? m.day.hiddenFertile : m.day.noPhase,
  )

  const position = $derived(phase ? curvePosition(info, a) : null)
  // The same days the estimate counts as possible, in a cycle of this length.
  const fertile = $derived.by((): [number, number] | null => {
    const length = info.length
    if (!length || info.chance === 'unknown') return null
    return [dayPosition(length - 23, length), dayPosition(length - 10, length)]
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
  // What she wrote, as label and value; a flag is a label alone.
  const logged = $derived.by((): [string, string?][] => {
    if (!entry) return []
    const { log } = m
    const rows: [string, string?][] = []
    if (entry.flow) rows.push([log.flowTitle, log.flow[entry.flow]])
    if (entry.moods) rows.push([log.moodTitle, entry.moods.map((v) => log.moods[v]).join(', ')])
    if (entry.energy) rows.push([log.energyTitle, log.energy[entry.energy]])
    if (entry.symptoms) rows.push([log.symptomsTitle, entry.symptoms.map((v) => log.symptoms[v]).join(', ')])
    if (entry.painStoppedMe) rows.push([log.painStoppedMe])
    if (entry.unprotectedSex) rows.push([log.sex, app.doc.settings.showSex ? undefined : m.day.sexNotOnCalendar])
    if (entry.emergencyPill) rows.push([log.emergencyPill])
    if (entry.note) rows.push([log.notes, entry.note])
    return rows
  })

  const title = $derived(fmtDate(date, date.slice(0, 4) === app.today.slice(0, 4) ? 'weekdayDayMonth' : 'full'))
</script>

<svelte:head><title>{fmtDate(date, 'dayMonth')} · {m.common.appName}</title></svelte:head>

<nav>
  <a href={resolve('/')}>← {m.day.calendar}</a>
  {#if date <= app.today}<a href={resolve('/log')}>{m.day.editLog}</a>{/if}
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
        {info.chance === 'unknown' ? m.chance.why[whyUnknown(a, date)] : m.chance.explain[info.chance]}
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
  /* Her own words and patterns, set apart from what is typical. */
  .own {
    padding: 0.875rem 1rem;
    border-radius: 1rem;
    background: var(--soft);
  }
  .own dl div:last-child {
    border: 0;
  }
</style>
