<!-- Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
     SPDX-License-Identifier: AGPL-3.0-or-later -->

<script lang="ts">
  import { resolve } from '$app/paths'
  import CycleChart from '#lib/components/CycleChart.svelte'
  import { patterns } from '#lib/cycle/patterns.ts'
  import { app } from '#lib/data/store.svelte.ts'
  import { fmtDate, m } from '#lib/i18n/index.svelte.ts'

  const SHOWN = 12
  const a = $derived(app.analysis)
  const found = $derived(
    patterns(app.doc, a).filter((p) => app.doc.settings.showFertile || p.when !== 'fertile'),
  )
  const judged = $derived(a.regularity === 'regular' || a.regularity === 'irregular')
  const headline = $derived.by(() => {
    const h = m.insights.headline
    if (a.regularity === 'regular') {
      if (a.unusual) return a.unusual === 'long' ? h.longer : h.shorter
      return a.provisional ? h.regularSoFar : h.regular
    }
    if (a.regularity === 'irregular') return a.provisional ? h.irregularSoFar : h.irregular
    return h[a.regularity]
  })
  // The two cycles that make an irregular history irregular.
  const cause = $derived(
    a.regularity === 'irregular'
      ? { short: a.used.findLast((c) => c.length === a.shortest)!, long: a.used.findLast((c) => c.length === a.longest)! }
      : null,
  )
</script>

<svelte:head><title>{m.nav.insights} · {m.common.appName}</title></svelte:head>

<h1>{headline}</h1>
{#if a.state.kind === 'paused'}<p>{m.insights.paused}</p>{/if}
{#if a.regularity === 'tooFew'}<p>{m.insights.needThree(a.lengths.length)}</p>{/if}
{#if a.lengths.length}
  <p>
    {m.insights.lengths(a.lengths.length, a.shortest!, a.longest!)}
    {#if judged}
      {m.insights.spread(a.longest! - a.shortest!, a.limit)}
      {#if app.doc.settings.birthYear}{m.insights.atYourAge}{/if}
    {/if}
    {#if a.regularity === 'unlabelled'}{m.insights.noAgreedLimit}{/if}
    <!-- The chart may show counted cycles that are too old for the figures. -->
    {#if a.cycles.filter((c) => c.counted).length > a.lengths.length}{m.insights.recentOnly}{/if}
  </p>
{:else if a.cycles.some((c) => c.counted)}
  <!-- All of them older than 12 months. -->
  <p>{m.insights.recentOnly}</p>
{/if}
{#if cause}
  <p>
    {m.insights.causedBy(
      fmtDate(cause.short.start, 'dayMonth'),
      a.shortest!,
      fmtDate(cause.long.start, 'dayMonth'),
      a.longest!,
    )}
  </p>
{/if}
{#if a.unusual || (a.longLate && !a.hormonal)}<p class="warn">{m.insights.unusual}</p>{/if}

{#if a.cycles.length}
  <CycleChart cycles={a.cycles.slice(-SHOWN)} today={a.today} ongoing={a.periodToday === 'open'} />
  <p class="hint">
    {m.insights.chartHint}
    {#if a.cycles.length > SHOWN}{m.insights.latestShown(SHOWN, a.cycles.length)}{/if}
  </p>
  {#if a.cycles.slice(-SHOWN).some((c) => c.length && !c.counted)}<p class="hint">{m.doctor.notCountedNote}</p>{/if}
{/if}

<dl>
  {#if a.median}
    <div>
      <dt>{m.insights.typicalCycle}</dt>
      <dd>{m.insights.typicalValue(a.usualMedian!)}</dd>
    </div>
  {/if}
  {#if a.periodLength.min}
    <div>
      <dt>{m.insights.periodLength}</dt>
      <dd>{m.insights.periodValue(a.periodLength.min, a.periodLength.max!)}</dd>
    </div>
  {/if}
</dl>
{#if a.periodLength.min && a.periodLength.min !== a.periodLength.max}
  <p>{m.insights.periodUsual(a.periodLength.shown)}</p>
{/if}
{#if a.periodLength.prolonged || a.longPeriod}
  {#if !a.longExpected}<p class="warn">{m.insights.prolonged}</p>{/if}
  <p>{m.insights.heavy}</p>
{/if}
{#if a.provisional}<p>{m.insights.provisional(a.lengths.length)}</p>{/if}

<h2>{m.insights.patternsTitle}</h2>
{#each found as p (p.when + p.what)}
  <p>{m.insights.pattern(p)}</p>
{:else}
  <p>{m.insights.noPatterns}</p>
{/each}

<details>
  <summary>{m.insights.causesTitle}</summary>
  <p>{m.insights.causes}</p>
</details>
<details>
  <summary>{m.insights.doctorTitle}</summary>
  <p>{m.insights.doctor}</p>
  <p class="warn">{m.insights.urgent}</p>
</details>
<a class="more" href={resolve('/doctor')}>{m.insights.toDoctor}<span aria-hidden="true">→</span></a>

<style>
  h1 {
    font-size: min(2rem, 9vw);
  }
  h2 {
    margin-top: 1.25rem;
  }
  p {
    margin: 0.5rem 0 0;
  }
  .warn {
    font-weight: 650;
  }
  .hint {
    color: var(--muted);
    font-size: 0.8125rem;
  }
  dl {
    display: flex;
    flex-wrap: wrap;
    gap: 0.75rem 1.5rem;
    margin: 1rem 0 0;
  }
  dl div {
    display: flex;
    flex: 1 1 8rem;
    flex-direction: column-reverse;
    justify-content: flex-end;
  }
  dt {
    font-size: 0.8125rem;
  }
  dd {
    margin: 0;
    font: 700 1.6rem/1.1 var(--display);
  }
  details {
    margin-top: 0.75rem;
    border-top: 1px solid var(--line);
  }
  summary,
  .more {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.75rem;
    min-height: 2.75rem;
    padding: 0.375rem 0;
    font-weight: 650;
    cursor: pointer;
  }
  summary::after {
    content: '+';
    font-size: 1.3rem;
  }
  details[open] summary::after {
    content: '−';
  }
  summary::-webkit-details-marker {
    display: none;
  }
  .more {
    margin-top: 0.75rem;
    border-block: 1px solid var(--line);
    color: inherit;
    text-decoration: none;
  }
</style>
