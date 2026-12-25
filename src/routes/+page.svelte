<!-- Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
     SPDX-License-Identifier: AGPL-3.0-or-later -->

<script lang="ts">
  import BackupNotice from '#lib/components/BackupNotice.svelte'
  import Calendar from '#lib/components/Calendar.svelte'
  import DayCards from '#lib/components/DayCards.svelte'
  import Hero from '#lib/components/Hero.svelte'
  import PeriodEditor from '#lib/components/PeriodEditor.svelte'
  import PromptCard from '#lib/components/PromptCard.svelte'
  import { app } from '#lib/data/store.svelte.ts'
  import { m } from '#lib/i18n/index.svelte.ts'

  let editor: PeriodEditor
  const periods = (target: string, from: EventTarget | null) => editor.show(target, from)
</script>

<svelte:head><title>{m.nav.calendar} · {m.common.appName}</title></svelte:head>

<h1 class="sr">{m.nav.calendar}</h1>
<Hero onperiods={periods} />
<BackupNotice onperiods={periods} />
<PromptCard onperiods={periods} />
<Calendar />
<DayCards />
<!-- With no period yet, the circle already offers to add one. -->
{#if app.doc.periods.length}
  <div>
    <button type="button" class="ghost" onclick={(e) => periods('all', e.currentTarget)}>{m.periodEditor.all}</button>
    <button type="button" class="ghost" onclick={(e) => periods('new', e.currentTarget)}>{m.periodEditor.add}</button>
  </div>
{/if}
<PeriodEditor bind:this={editor} />

<style>
  div {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 0.5rem;
    margin-top: 1.25rem;
  }
</style>
