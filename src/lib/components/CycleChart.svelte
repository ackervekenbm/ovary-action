<!-- Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
     SPDX-License-Identifier: AGPL-3.0-or-later -->

<!-- One line per cycle and one dot per day. Period days are the large dots, so it reads without colour. -->
<script lang="ts">
  import type { Cycle } from '#lib/cycle/analyse.ts'
  import { daysBetween } from '#lib/cycle/dates.ts'
  import { fmtDate, m, openPeriod } from '#lib/i18n/index.svelte.ts'

  let { cycles, today, ongoing }: { cycles: Cycle[]; today: string; ongoing: boolean } = $props()

  // Longer cycles than this end in a plus, so one long gap does not shrink all the others to nothing.
  const MOST = 60
  const rows = $derived(cycles.map((c) => ({ ...c, days: c.length ?? daysBetween(c.start, today) + 1 })))
  const scale = $derived(Math.min(Math.max(30, ...rows.map((r) => r.days)), MOST))

  function period(c: Cycle) {
    if (!c.open) return m.insights.periodOf(c.confirmedDays)
    // Only the last cycle's period can still be running.
    return m.insights.periodIs(openPeriod(ongoing && !c.end, c, (d) => fmtDate(d, 'full')).filter(Boolean).join(', '))
  }
</script>

<ul aria-label={m.insights.chartLabel}>
  {#each rows as r (r.start)}
    {let running = $derived(r.length === undefined)}
    <li>
      <span aria-hidden="true">{fmtDate(r.start, 'short')}</span>
      <svg viewBox="0 0 {scale * 6 + 6} 10" aria-hidden="true">
        {#each { length: Math.min(r.days, MOST) }, i (i)}
          <circle cx={i * 6 + 3} cy="5" r={i < r.confirmedDays ? 2.8 : 1.2} class={{ period: i < r.confirmedDays }} />
        {/each}
        {#if running && r.days <= MOST}<circle class="now" cx={r.days * 6 - 3} cy="5" r="3.8" />{/if}
        {#if r.days > MOST}<path d="M{MOST * 6} 5h6m-3-3v6" />{/if}
      </svg>
      <b aria-hidden="true">{running ? m.insights.running : r.days}</b>
      <span class="sr">
        {fmtDate(r.start, 'full')}: {running ? m.insights.runningDay(r.days) : m.insights.cycleOf(r.days)},
        {period(r)}{!running && !r.counted ? `, ${m.insights.notCounted}` : ''}
      </span>
      {#if !running && !r.counted}<small aria-hidden="true">{m.insights.notCounted}</small>{/if}
    </li>
  {/each}
</ul>

<style>
  ul {
    margin: 1rem 0 0.375rem;
    padding: 0;
    list-style: none;
    font-size: 0.8125rem;
    container-type: inline-size;
  }
  li {
    position: relative;
    display: grid;
    grid-template-columns: 3.6em minmax(0, 1fr) 2.6em;
    align-items: center;
    column-gap: 0.5rem;
    min-height: 1.35rem;
  }
  b {
    text-align: right;
  }
  small {
    grid-column: 2 / -1;
    color: var(--muted);
    text-align: right;
  }
  svg {
    display: block;
    width: 100%;
    fill: var(--ink);
  }
  .period {
    fill: var(--periodLine);
  }
  .now {
    fill: none;
    stroke: var(--ink);
    stroke-width: 1.5;
  }
  path {
    stroke: var(--ink);
    stroke-width: 1.5;
  }
  /* Large text or a narrow screen: the dots get a line of their own. */
  @container (max-width: 18em) {
    li {
      grid-template-columns: 1fr auto;
      margin-bottom: 0.375rem;
    }
    svg {
      grid-column: 1 / -1;
      grid-row: 2;
    }
    small {
      grid-column: 1 / -1;
    }
  }
</style>
