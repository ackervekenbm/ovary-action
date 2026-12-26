<!-- Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
     SPDX-License-Identifier: AGPL-3.0-or-later -->

<!-- What the marks mean. Only the marks that can appear with the current settings. -->
<script lang="ts">
  import type { Marks } from '#lib/calendar.ts'
  import { app } from '#lib/data/store.svelte.ts'
  import { m } from '#lib/i18n/index.svelte.ts'
  import DayMark from './DayMark.svelte'

  type Key = keyof typeof m.calendar.legend
  const alone = { starts: true, ends: true }
  const items = $derived.by(() => {
    const { showFertile, showPossible, showSex } = app.doc.settings
    const all: [Key, Partial<Marks>, boolean][] = [
      ['logged', { band: 'logged', ...alone }, true],
      ['expected', { band: 'expected', ...alone }, true],
      ['possible', { possible: true }, showPossible],
      ['fertilePast', { band: 'fertile', ...alone }, showFertile],
      ['fertileAhead', { band: 'fertile', coming: true, ...alone }, showFertile],
      ['likeliest', { band: 'fertile', likeliest: true, ...alone }, showFertile],
      ['ovulation', { band: 'fertile', ovulation: true, ...alone }, showFertile],
      ['today', {}, true],
      ['entry', { entry: true }, true],
      ['sex', { sex: true }, showSex],
    ]
    return all.filter(([, , shown]) => shown)
  })
</script>

<div class="legend" id="legend">
  <ul>
    {#each items as [key, marks] (key)}
      <li><span class="sample"><DayMark day={4} {marks} today={key === 'today'} /></span>{m.calendar.legend[key]}</li>
    {/each}
  </ul>
  {#if app.doc.settings.showFertile}<p>{m.common.notContraception}</p>{/if}
</div>

<style>
  .legend {
    margin: 0.25rem 0 0.5rem;
    padding: 0.6rem 0.75rem;
    border-radius: 0.875rem;
    background: var(--soft);
    font-size: 0.85rem;
  }
  ul {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(8.5rem, 1fr));
    gap: 0.25rem 0.6rem;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  li {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    line-height: 1.2;
  }
  .sample {
    flex: none;
    width: 44px;
    height: 38px;
  }
  p {
    margin: 0.4rem 0 0;
  }
</style>
