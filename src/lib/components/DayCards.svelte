<!-- Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
     SPDX-License-Identifier: AGPL-3.0-or-later -->

<!-- The selected day: a heading and cards that open its details. -->
<script lang="ts">
  import { resolve } from '$app/paths'
  import { shownDay } from '#lib/calendar.ts'
  import { app } from '#lib/data/store.svelte.ts'
  import { BOX, OESTROGEN, PROGESTERONE } from '#lib/hormones.ts'
  import { fmtDate, m } from '#lib/i18n/index.svelte.ts'
  import ChanceMeter from './ChanceMeter.svelte'
  import Icon from './Icon.svelte'

  const date = $derived(app.selected)
  const info = $derived(shownDay(app.analysis, app.doc, date))

  const about = $derived.by(() => {
    const { legend, cards } = m.calendar
    if (info.period === 'logged') return legend.logged
    if (info.period === 'expected') return legend.expected
    if (info.phase === 'overdue') return cards.late
    if (info.ovulation) return legend.ovulation
    if (info.fertile) return date > app.today ? legend.fertileAhead : legend.fertilePast
    return ''
  })
</script>

<div class="head">
  <h3>
    {date === app.today ? `${m.common.today}, ${fmtDate(date, 'dayMonth')}` : fmtDate(date, 'weekdayDayMonth')}
  </h3>
  {#if date <= app.today}
    <a href={resolve('/log')}>{m.calendar.cards.editDay}</a>
  {:else}
    <a href={resolve('/day')}>{m.calendar.cards.details}</a>
  {/if}
</div>

{#if info.cycleDay}
  <div class="cards">
    <a href={resolve('/day')}>
      <span>{m.calendar.cards.cycleDay}</span>
      <span class="number">
        {#if info.estimatedDay}
          <span aria-hidden="true">~{info.cycleDay}</span><span class="sr">{m.day.aboutDay(info.cycleDay)}</span>
        {:else}
          {info.cycleDay}
        {/if}
      </span>
      <em>{about}</em>
    </a>
    {#if app.doc.settings.showFertile}
      <a href={resolve('/day')}>
        <span>{m.calendar.cards.chance}</span>
        <ChanceMeter chance={info.chance} />
        <em>{m.chance.level[info.chance]}</em>
      </a>
    {/if}
    {#if info.phase}
      <a href={resolve('/day')}>
        <span>{m.calendar.cards.hormones}</span>
        <svg width={BOX.width} height={BOX.height} viewBox="0 0 {BOX.width} {BOX.height}" aria-hidden="true">
          <path d={OESTROGEN} />
          <path class="second" d={PROGESTERONE} />
        </svg>
        <em>{m.calendar.cards.hormonesShort[info.phase]}</em>
      </a>
      <a href={resolve('/day')}>
        <span>{m.calendar.cards.libido}</span>
        <span class="glyph"><Icon name="heart" size={38} /></span>
        <em>{info.phase === 'fertile' ? m.calendar.cards.libidoFertile : m.calendar.cards.libidoOther}</em>
      </a>
      <a href={resolve('/day')}>
        <span>{m.calendar.cards.mood}</span>
        <span class="glyph"><Icon name="wave" size={38} /></span>
        <em>{info.phase === 'late' || info.phase === 'period' ? m.calendar.cards.moodDip : m.calendar.cards.moodOther}</em>
      </a>
    {/if}
  </div>
{/if}
<!-- Also without cards: the month above can still show fertile days. -->
{#if app.doc.settings.showFertile && app.analysis.cycles.length}<p>{m.common.notContraception}</p>{/if}

<style>
  .head {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 0 1rem;
    margin-top: 0.5rem;
  }
  h3 {
    font-size: 1.19rem;
    font-weight: 600;
  }
  .head a {
    display: inline-flex;
    align-items: center;
    min-height: 2.75rem;
    font-weight: 650;
    text-decoration: none;
  }
  .cards {
    display: flex;
    gap: 0.625rem;
    margin: 0 -1.25rem;
    padding: 4px 1.25rem;
    overflow-x: auto;
    scroll-padding: 1.25rem;
    scrollbar-width: none;
  }
  .cards a {
    display: flex;
    /* Two share the row; more than fit scroll sideways. */
    flex: 1 0 7rem;
    flex-direction: column;
    align-items: center;
    justify-content: space-between;
    gap: 0.25rem;
    min-height: 7.75rem;
    padding: 0.625rem 0.5rem;
    border-radius: 1.125rem;
    background: var(--soft);
    color: var(--ink);
    font-size: 0.8125rem;
    line-height: 1.2;
    text-align: center;
    text-decoration: none;
    hyphens: auto;
  }
  .cards a:nth-child(2) {
    background: var(--fertile);
  }
  .cards a:nth-child(3) {
    background: color-mix(in srgb, var(--ring) 38%, var(--bg));
  }
  .cards a:nth-child(4) {
    background: color-mix(in srgb, var(--period) 55%, var(--bg));
  }
  em {
    font-style: normal;
    font-weight: 650;
  }
  .number {
    display: grid;
    place-items: center;
    min-width: 2.75rem;
    min-height: 2.75rem;
    border: 3px solid var(--ring);
    border-radius: 1.5rem;
    font: 500 1.25rem var(--display);
  }
  svg path {
    fill: none;
    stroke: var(--ink);
    stroke-width: 2.6;
    stroke-linecap: round;
  }
  svg .second {
    stroke: var(--fertileInk);
    stroke-dasharray: 5 4;
  }
  .glyph {
    color: var(--accent);
  }
  p {
    margin: 0.25rem 0 0;
    color: var(--muted);
    font-size: 0.8125rem;
  }
</style>
