<!-- Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
     SPDX-License-Identifier: AGPL-3.0-or-later -->

<!-- The typical curve with one day marked. Lines differ by dashes and the key names them, so it reads
     without colour; the text above it says the same in words. -->
<script lang="ts">
  import { BOX, curveX, OESTROGEN, PROGESTERONE } from '#lib/hormones.ts'
  import { m } from '#lib/i18n/index.svelte.ts'

  let { position, fertile, dayLabel }: { position: number; fertile: [number, number] | null; dayLabel: string } = $props()
</script>

<figure>
  <svg
    viewBox="0 0 {BOX.width} {BOX.height}"
    preserveAspectRatio="none"
    role="img"
    aria-label={m.day.chart.label}
  >
    {#if fertile}
      <rect class="fertile" x={curveX(fertile[0])} width={curveX(fertile[1]) - curveX(fertile[0])} height={BOX.height} />
    {/if}
    <path d={OESTROGEN} />
    <path class="second" d={PROGESTERONE} />
    <line x1={curveX(position)} x2={curveX(position)} y2={BOX.height} />
  </svg>
  <span>{m.day.chart.dayOne}</span>
  <ul>
    <li><i></i>{m.day.chart.oestrogen}</li>
    <li><i class="second"></i>{m.day.chart.progesterone}</li>
    <li><i class="day"></i>{dayLabel}</li>
    {#if fertile}<li><i class="band"></i>{m.day.chart.fertile}</li>{/if}
  </ul>
</figure>

<style>
  figure {
    margin: 0.75rem 0 0;
    font-size: 0.8125rem;
    font-weight: 600;
  }
  svg {
    display: block;
    width: 100%;
    height: 7rem;
    overflow: visible;
  }
  path,
  line {
    fill: none;
    stroke: var(--ink);
    stroke-width: 2.6;
    stroke-linecap: round;
    vector-effect: non-scaling-stroke;
  }
  .second {
    stroke: var(--fertileInk);
    stroke-dasharray: 6 5;
  }
  line {
    stroke: var(--today);
    stroke-width: 3;
  }
  .fertile {
    fill: var(--fertile);
  }
  ul {
    display: flex;
    flex-wrap: wrap;
    gap: 0.25rem 1rem;
    margin: 0.5rem 0 0;
    padding: 0;
    list-style: none;
  }
  li {
    display: flex;
    align-items: center;
    gap: 0.375rem;
  }
  i {
    width: 1.25rem;
    border-top: 3px solid var(--ink);
  }
  i.second {
    border-top: 3px dashed var(--fertileInk);
  }
  i.day {
    width: 0;
    height: 1rem;
    border: 0;
    border-left: 3px solid var(--today);
  }
  i.band {
    height: 0.875rem;
    border: 1px solid var(--fertileLine);
    background: var(--fertile);
  }
</style>
