<!-- Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
     SPDX-License-Identifier: AGPL-3.0-or-later -->

<!-- One day with its marks: a calendar cell, and a sample in the legend. Every mark has its own shape. -->
<script lang="ts">
  import type { Marks } from '#lib/calendar.ts'

  let {
    day,
    marks = {},
    today = false,
    selected = false,
  }: { day: number; marks?: Partial<Marks>; today?: boolean; selected?: boolean } = $props()
</script>

<span class={['mark', { today, selected }]} aria-hidden="true">
  {#if marks.band}
    <span
      class={['band', marks.band, { coming: marks.coming, likeliest: marks.likeliest, starts: marks.starts, ends: marks.ends }]}
    ></span>
  {/if}
  {#if marks.possible}<span class="may"></span>{/if}
  <span class="n">{day}</span>
  {#if marks.likeliest}<span class="dot"></span>{/if}
  {#if marks.ovulation}<span class="ovulation"></span>{/if}
  {#if marks.entry}
    <svg class="entry" viewBox="0 0 12 12"><path d="M1 11l.8-3L8 1.8 10.2 4 4 10.2z" /></svg>
  {/if}
  {#if marks.sex}
    <svg class="sex" viewBox="0 0 12 12"><path d="M6 10.5C2 7.5 1 6 1 4a2.5 2.5 0 0 1 5-.5A2.5 2.5 0 0 1 11 4c0 2-1 3.5-5 6.5z" /></svg>
  {/if}
</span>

<style>
  .mark {
    position: relative;
    display: grid;
    place-items: center;
    width: 100%;
    height: 100%;
  }
  .band {
    position: absolute;
    inset: 3px 0;
    border: 0 solid transparent;
  }
  .logged {
    background: var(--period);
  }
  .expected {
    border-width: 2px 0;
    border-style: dashed;
    border-color: var(--periodLine);
  }
  .fertile {
    background: var(--fertile);
  }
  .fertile.likeliest {
    background: var(--fertileStrong);
  }
  /* A line under past fertile days, so that they differ from logged ones in shape too. */
  .fertile:not(.coming) {
    border-bottom: 2px solid var(--fertileLine);
  }
  .fertile.coming {
    border-width: 2px 0;
    border-style: solid;
    border-color: var(--fertileLine);
    background: none;
  }
  .starts {
    left: 3px;
    border-radius: 20px 0 0 20px;
  }
  .ends {
    right: 3px;
    border-radius: 0 20px 20px 0;
  }
  .starts.ends {
    border-radius: 20px;
  }
  .expected.starts,
  .coming.starts {
    border-left-width: 2px;
  }
  .expected.ends,
  .coming.ends {
    border-right-width: 2px;
  }
  .may {
    position: absolute;
    bottom: 1px;
    width: 18px;
    border-bottom: 3px dotted var(--periodLine);
  }
  /* Clear of the fertile outline, which the dots would otherwise only thicken. */
  .coming ~ .may {
    bottom: 7px;
  }
  /* Inside the circle of today and of the selected day, which would hide them. */
  .today .may,
  .selected .may {
    z-index: 1;
    bottom: 7px;
  }
  .today .may {
    border-color: var(--onToday);
  }
  /* A likeliest day's dot moves up with them. */
  .coming ~ .may ~ .dot {
    bottom: 11px;
  }
  /* The fill alone is pale: with more contrast asked for, logged days get a line too. */
  @media (prefers-contrast: more) {
    .logged {
      border-width: 2px 0;
      border-style: solid;
      border-color: var(--periodLine);
    }
    .logged.starts {
      border-left-width: 2px;
    }
    .logged.ends {
      border-right-width: 2px;
    }
  }
  .n {
    position: relative;
    display: grid;
    place-items: center;
    width: min(2.125rem, 100%);
    aspect-ratio: 1;
    border-radius: 50%;
    font-size: min(1.0625rem, 8vw);
    font-weight: 500;
    line-height: 1;
  }
  .today .n {
    background: var(--today);
    color: var(--onToday);
    font-weight: 700;
  }
  .selected .n {
    box-shadow: 0 0 0 2px var(--ink);
  }
  .today.selected .n {
    box-shadow:
      0 0 0 2px var(--bg),
      0 0 0 4px var(--ink);
  }
  .dot {
    position: absolute;
    bottom: 7px;
    width: 5px;
    height: 5px;
    border-radius: 50%;
    background: var(--fertileInk);
  }
  /* Inside the circle, clear of the line under it. */
  .today .dot {
    bottom: 8px;
    background: var(--onToday);
  }
  :is(.today, .selected) .may ~ .dot {
    bottom: 11px;
  }
  /* A ring on the band's top edge, clear of the number; the dot of a likeliest day is filled and below it. */
  .ovulation {
    position: absolute;
    top: -1px;
    width: 10px;
    height: 10px;
    border: 2.5px solid var(--fertileInk);
    border-radius: 50%;
    background: var(--bg);
  }
  /* No backgrounds or shadows there: logged days get a double line, and the circles their own fill or outline. */
  @media (forced-colors: active) {
    .logged {
      border-width: 6px 0;
      border-style: double;
    }
    .logged.starts {
      border-left-width: 6px;
    }
    .logged.ends {
      border-right-width: 6px;
    }
    .today .n {
      background: Highlight;
      color: HighlightText;
      forced-color-adjust: none;
    }
    .selected .n {
      outline: 2px solid CanvasText;
    }
    .today.selected .n {
      outline-offset: 2px;
    }
    .dot {
      background: CanvasText;
      forced-color-adjust: none;
    }
    .today .dot {
      background: HighlightText;
    }
    .today .may {
      border-color: HighlightText;
      forced-color-adjust: none;
    }
  }
  svg {
    position: absolute;
    width: 11px;
    height: 11px;
    fill: currentColor;
  }
  /* Kept apart from the lines behind it. */
  @media (forced-colors: active) {
    svg {
      z-index: 1;
      overflow: visible;
      fill: CanvasText;
      stroke: Canvas;
      stroke-width: 4px;
      paint-order: stroke;
      forced-color-adjust: none;
    }
  }
  .entry {
    right: 4px;
    bottom: 5px;
  }
  .sex {
    top: 2px;
    right: 3px;
  }
</style>
