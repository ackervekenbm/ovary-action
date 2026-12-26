<!-- Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
     SPDX-License-Identifier: AGPL-3.0-or-later -->

<script lang="ts">
  import { tick } from 'svelte'
  import { marks, monthGrid, type Marks } from '#lib/calendar.ts'
  import { addDays } from '#lib/cycle/dates.ts'
  import { app } from '#lib/data/store.svelte.ts'
  import { fmtDate, m, weekdays } from '#lib/i18n/index.svelte.ts'
  import DayMark from './DayMark.svelte'
  import Icon from './Icon.svelte'
  import Legend from './Legend.svelte'

  // Follows the selected day. A month that was turned to stays, also when a new day moves "today" on.
  let turned = $state<string | null>(null)
  const month = $derived(turned ?? app.selected.slice(0, 7))
  let legend = $state(false)
  let grid: HTMLElement

  const days = $derived(
    monthGrid(month, app.doc.settings.weekStart)
      .flat()
      .map((date) => ({ date, marks: marks(app.analysis, app.doc, date) })),
  )
  // One day in the month takes the Tab key; the arrows do the rest.
  const tabStop = $derived(days.some((d) => d.date === app.selected) ? app.selected : `${month}-01`)

  // 31 days after the 1st is always in the next month, and a day before it in the previous one.
  function turn(by: 1 | -1) {
    const next = addDays(`${month}-01`, by > 0 ? 31 : -1).slice(0, 7)
    turned = next === app.selected.slice(0, 7) ? null : next
  }
  function pick(date: string) {
    turned = null
    app.selected = date
  }

  function name(date: string, mk: Marks): string {
    const { legend: say } = m.calendar
    return [
      fmtDate(date, 'weekdayDayMonth'),
      mk.band === 'logged' && say.logged,
      mk.band === 'expected' && say.expected,
      mk.band === 'fertile' && (mk.coming ? say.fertileAhead : say.fertilePast),
      mk.likeliest && say.likeliest,
      mk.ovulation && say.ovulation,
      mk.possible && say.possible,
      mk.entry && say.entry,
      mk.sex && say.sex,
      date === app.today && m.common.today,
    ]
      .filter(Boolean)
      .join(', ')
  }

  const steps: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }
  async function move(event: KeyboardEvent, from: string) {
    const step = steps[event.key]
    if (!step) return
    event.preventDefault()
    const date = addDays(from, step)
    pick(date)
    await tick()
    grid.querySelector<HTMLElement>(`[data-date="${date}"]`)?.focus()
  }
</script>

<div class="month">
  <button type="button" aria-label={m.calendar.previousMonth} onclick={() => turn(-1)}><Icon name="previous" /></button>
  <h2 aria-live="polite">{fmtDate(`${month}-01`, 'month')}</h2>
  <button type="button" aria-label={m.calendar.nextMonth} onclick={() => turn(1)}><Icon name="next" /></button>
  <button
    type="button"
    aria-label={m.calendar.legendButton}
    aria-expanded={legend}
    aria-controls={legend ? 'legend' : undefined}
    onclick={() => (legend = !legend)}><Icon name="info" /></button
  >
</div>
{#if legend}<Legend />{/if}

<div class="bleed">
  <div class="week" aria-hidden="true">
    {#each weekdays(app.doc.settings.weekStart) as day (day)}<span>{day}</span>{/each}
  </div>
  <div class="grid" role="group" aria-label={fmtDate(`${month}-01`, 'month')} bind:this={grid}>
    {#each days as { date, marks: mk } (date)}
      <button
        type="button"
        class={{ out: date.slice(0, 7) !== month }}
        data-date={date}
        tabindex={date === tabStop ? 0 : -1}
        aria-label={name(date, mk)}
        aria-pressed={date === app.selected}
        onclick={() => pick(date)}
        onkeydown={(e) => move(e, date)}
      >
        <DayMark day={Number(date.slice(8))} marks={mk} today={date === app.today} selected={date === app.selected} />
      </button>
    {/each}
  </div>
</div>

<style>
  .month {
    display: grid;
    grid-template-columns: 44px minmax(0, 1fr) 44px 44px;
    align-items: center;
    /* Centres the month over the page where there is room for it. */
    margin: 0 -0.75rem;
    padding-left: clamp(0px, 100% - 18rem, 44px);
    color: var(--accent);
  }
  .month button {
    display: grid;
    min-width: 0;
    place-items: center;
  }
  h2 {
    font-size: min(1.44rem, 6.8vw);
    font-weight: 500;
    text-align: center;
  }
  /* Uses the page margins too, so that seven columns stay wide enough for a finger. */
  .bleed {
    margin: 0 -1.25rem;
    padding: 0 6px;
  }
  .week,
  .grid {
    display: grid;
    grid-template-columns: repeat(7, minmax(0, 1fr));
  }
  .week {
    padding: 0.125rem 0 0.25rem;
    color: var(--muted);
    font-size: min(0.8125rem, 3.4vw);
    font-weight: 600;
    text-align: center;
  }
  .grid {
    row-gap: 3px;
  }
  .grid button {
    min-width: 0;
    height: max(44px, 2.75rem);
  }
  .out {
    color: var(--muted);
  }
</style>
