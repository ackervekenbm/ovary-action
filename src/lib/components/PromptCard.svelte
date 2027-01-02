<!-- Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
     SPDX-License-Identifier: AGPL-3.0-or-later -->

<!-- The first open question about the periods. Nothing changes until it is answered. -->
<script lang="ts">
  import { prompts } from '#lib/cycle/prompts.ts'
  import type { Period } from '#lib/cycle/types.ts'
  import { mayEnd } from '#lib/data/csv.ts'
  import { movePeriod } from '#lib/data/periods.ts'
  import { app } from '#lib/data/store.svelte.ts'
  import { fmtDate, m } from '#lib/i18n/index.svelte.ts'
  import { focusCircle, once } from '#lib/press.ts'
  import DateField from './DateField.svelte'
  import SaveError from './SaveError.svelte'

  let { onperiods }: { onperiods: (target: string, from: EventTarget | null) => void } = $props()

  const prompt = $derived(prompts(app.doc, app.analysis)[0])
  // Another period after this one rules out "still going".
  const latest = $derived(prompt && !app.doc.periods.some((p) => p.start > prompt.start))
  const when = $derived(
    prompt && fmtDate(prompt.start, prompt.start.slice(0, 4) === app.today.slice(0, 4) ? 'dayMonth' : 'full'),
  )

  // The typed day belongs to one question, so a new question starts empty. A reload makes a new
  // object for the same question, so this goes by what it says.
  const asked = $derived(prompt && `${prompt.kind} ${prompt.start}`)
  let lastDay = $derived.by(() => {
    void asked
    return ''
  })
  let wrong = $derived.by(() => {
    void asked
    return ''
  })
  let failed = $state(false)
  const id = $props.id()

  function answer(change: Partial<Period>) {
    const { start } = prompt!
    const today = app.today
    return once(async () => {
      const ok = await app.save((d) => {
        const period = d.periods.find((p) => p.start === start)
        movePeriod(d, start, { ...period!, ...change }, today)
      })
      failed = !ok
      if (ok) await focusCircle()
      return ok
    })
  }
  // Also ignored right after a change: the next question's button may be under the same finger.
  const edit = (target: string, from: EventTarget | null) => once(async () => (onperiods(target, from), false))

  function end(event: SubmitEvent) {
    event.preventDefault()
    if (!lastDay) wrong = m.errors.invalid
    else if (lastDay > app.today) wrong = m.periodEditor.inFuture
    else if (lastDay < prompt!.start) wrong = m.periodEditor.endBeforeStart
    else if (!mayEnd(app.doc.periods.find((p) => p.start === prompt!.start)!, lastDay)) wrong = m.errors.invalid
    else {
      wrong = ''
      void answer({ end: lastDay, runningOn: undefined })
    }
  }
</script>

{#if prompt}
  <section aria-labelledby="prompt">
    <p id="prompt">{m.prompts[prompt.kind](when!)}</p>
    {#if prompt.kind === 'periodEnd'}
      <form onsubmit={end} novalidate>
        <label>
          {m.prompts.pickEnd}
          <DateField min={prompt.start} max={app.today} bind:value={lastDay} aria-invalid={!!wrong} aria-describedby={wrong ? id : undefined} />
        </label>
        <button class="pill">{m.common.save}</button>
      </form>
      {#if wrong}<p {id} class="wrong" role="alert">{wrong}</p>{/if}
      {#if latest}
        <button type="button" class="ghost" onclick={() => answer({ runningOn: app.today })}>
          {m.prompts.stillGoing}
        </button>
      {/if}
    {:else if prompt.kind === 'tooClose'}
      <button type="button" class="pill" onclick={() => answer({ closeOk: true })}>{m.prompts.bothRight}</button>
      <button type="button" class="ghost" onclick={(e) => edit(prompt.start, e.currentTarget)}>{m.prompts.fix}</button>
    {:else if prompt.kind === 'overlap'}
      <button type="button" class="pill" onclick={(e) => edit(prompt.start, e.currentTarget)}>{m.prompts.fix}</button>
    {:else}
      <button type="button" class="pill" onclick={(e) => edit('new', e.currentTarget)}>{m.prompts.addMissing}</button>
      <button type="button" class="ghost" onclick={() => answer({ missedBefore: false })}>{m.prompts.gapRight}</button>
    {/if}
    <!-- A later save that works clears the store's error, and this with it. -->
    {#if failed && app.saveError}<SaveError />{/if}
  </section>
{/if}

<style>
  section {
    display: flex;
    flex-wrap: wrap;
    align-items: end;
    gap: 0.5rem;
    margin: 0.25rem 0 0.75rem;
    padding: 0.875rem 1rem;
    border: 2px solid var(--accent);
    border-radius: 1rem;
    background: var(--surface);
  }
  p {
    width: 100%;
    margin: 0;
    font-weight: 600;
  }
  form {
    display: flex;
    flex-wrap: wrap;
    align-items: end;
    gap: 0.5rem;
    max-width: 100%;
  }
  label {
    display: flex;
    flex-direction: column;
    max-width: 100%;
    font-size: 0.85rem;
  }
</style>
