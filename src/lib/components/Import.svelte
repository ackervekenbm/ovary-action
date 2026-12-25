<!-- Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
     SPDX-License-Identifier: AGPL-3.0-or-later -->

<!-- Past dates from a file: everything is shown before anything is saved. -->
<script lang="ts">
  import type { Period } from '#lib/cycle/types.ts'
  import { headerNames, importPeriods, MAX_BYTES, parseCsv, undoImport, type Order } from '#lib/data/csv.ts'
  import { app } from '#lib/data/store.svelte.ts'
  import { fmtDate, m } from '#lib/i18n/index.svelte.ts'
  import { once } from '#lib/press.ts'
  import Choice from './Choice.svelte'
  import SaveError from './SaveError.svelte'

  let text = $state.raw<string>()
  let order = $state<Order>()
  let skip = $state(false)
  let problem = $state<'' | 'tooBig' | 'unreadable'>('')
  let done = $state.raw<{ added: Period[]; before: Period[] }>()
  let undone = $state(false)
  let failed = $state(false)

  const parsed = $derived(text === undefined ? undefined : parseCsv(text, app.today, app.doc, order))
  const count = $derived(parsed?.periods.length ?? 0)

  async function choose(input: HTMLInputElement) {
    const file = input.files?.[0]
    if (!file) return
    text = order = done = undefined
    skip = undone = failed = false
    problem = file.size > MAX_BYTES ? 'tooBig' : ''
    const reading = problem ? undefined : file.text()
    // So that the same file can be chosen again.
    input.value = ''
    try {
      text = await reading
    } catch {
      problem = 'unreadable'
    }
  }

  const confirm = () =>
    once(async () => {
      const added = parsed!.periods
      const before = app.doc.periods
      const today = app.today
      failed = !(await app.save((d) => importPeriods(d, added, today)))
      if (failed) return false
      done = { added, before }
      text = undefined
      return true
    })

  const undo = () =>
    once(async () => {
      const { added, before } = done!
      failed = !(await app.save((d) => undoImport(d, added, before)))
      if (failed) return false
      done = undefined
      undone = true
      return true
    }, true)
</script>

<div class="stack">
  <p>{m.import.explain}</p>
  <p class="hint">{m.import.columns(headerNames.start.join(', '), headerNames.end.join(', '))}</p>
  <label>
    {m.import.choose}
    <input type="file" onchange={(e) => choose(e.currentTarget)} />
  </label>
  {#if problem || parsed?.unreadable}
    <p class="wrong" role="alert">{problem === 'tooBig' ? m.import.tooBig : m.import.unreadable}</p>
  {:else if parsed}
    {#if parsed.ambiguous || order}
      <fieldset>
        <legend>{m.import.dateOrder}</legend>
        <div class="buttons">
          <Choice type="radio" name="order" label={m.import.dayFirst} checked={order === 'dmy'} onpick={() => ((order = 'dmy'), (skip = false))} />
          <Choice type="radio" name="order" label={m.import.monthFirst} checked={order === 'mdy'} onpick={() => ((order = 'mdy'), (skip = false))} />
        </div>
      </fieldset>
    {/if}
    {#if !parsed.ambiguous}
      {#if parsed.problems.length}
        <h2>{m.import.problemsTitle}</h2>
        <ul>
          {#each parsed.problems.slice(0, 50) as p (p.line)}
            <li>{m.import.problem(p.line, m.import.reasons[p.reason])}</li>
          {/each}
          {#if parsed.problems.length > 50}<li>… (+{parsed.problems.length - 50})</li>{/if}
        </ul>
        {#if count}
          <label class="check"><input type="checkbox" bind:checked={skip} />{m.import.skipLines}</label>
        {/if}
      {/if}
      {#if count}
        <p><b>{m.import.found(count)}</b></p>
        <p>{m.restore.range(fmtDate(parsed.periods[0]!.start, 'full'), fmtDate(parsed.periods.at(-1)!.end ?? parsed.periods.at(-1)!.start, 'full'))}</p>
        <button type="button" class="pill" disabled={parsed.problems.length > 0 && !skip} onclick={confirm}>
          {m.import.confirm(count)}
        </button>
      {:else}
        <p>{m.import.nothing}</p>
      {/if}
    {/if}
  {/if}
  {#if failed}<SaveError />{/if}
  <p role="status">{done ? m.import.imported(done.added.length) : undone ? m.import.undone : ''}</p>
  {#if done}<button type="button" class="ghost" onclick={undo}>{m.common.undo}</button>{/if}
</div>

<style>
  input[type='file'] {
    min-height: 2.75rem;
    max-width: 100%;
    font: inherit;
  }
  fieldset {
    min-width: 0;
    margin: 0;
    padding: 0;
    border: 0;
  }
  legend {
    margin-bottom: 0.375rem;
    padding: 0;
    font-weight: 600;
  }
  ul {
    margin: 0;
    padding-left: 1.25rem;
  }
  p:empty {
    display: none;
  }
</style>
