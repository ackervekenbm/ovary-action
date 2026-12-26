<!-- Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
     SPDX-License-Identifier: AGPL-3.0-or-later -->

<!-- Past dates from a file: everything is shown before anything is saved. -->
<script lang="ts">
  import { daysBetween } from '#lib/cycle/dates.ts'
  import type { Period } from '#lib/cycle/types.ts'
  import { headerNames, importPeriods, MAX_BYTES, mayConfirm, parseCsv, undoImport, type Order } from '#lib/data/csv.ts'
  import { app } from '#lib/data/store.svelte.ts'
  import { finished } from '#lib/finished.svelte.ts'
  import { fmtDate, fmtRange, m } from '#lib/i18n/index.svelte.ts'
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

  // Lines whose long period she says is right.
  let confirmed = $state.raw<number[]>([])

  const parsed = $derived(text === undefined ? undefined : parseCsv(text, app.today, app.doc, order, confirmed))
  // Every line with a problem, the long ones also after she has ticked them.
  const listed = $derived.by(() => {
    if (!parsed) return []
    const all = parseCsv(text!, app.today, app.doc, order).problems
    const now = new Map(parsed.problems.map((p) => [p.line, p]))
    const lines = [...new Set([...all, ...parsed.problems].map((p) => p.line))].sort((a, b) => a - b)
    return lines.map((line) => ({
      line,
      long: all.find((p) => p.line === line)?.period,
      reason: now.get(line)?.reason,
    }))
  })
  const allow = (line: number, on: boolean) =>
    (confirmed = on ? [...confirmed, line] : confirmed.filter((l) => l !== line))
  const count = $derived(parsed?.periods.length ?? 0)

  const line = (p: Period) =>
    p.end
      ? `${fmtRange(p.start, p.end, 'full')} · ${m.common.days(daysBetween(p.start, p.end) + 1)}`
      : `${fmtDate(p.start, 'full')} · ${m.periodEditor.noEnd}`

  async function choose(input: HTMLInputElement) {
    const file = input.files?.[0]
    if (!file) return
    text = order = done = undefined
    confirmed = []
    skip = undone = failed = false
    problem = file.size > MAX_BYTES ? 'tooBig' : ''
    const reading = problem ? undefined : file.text()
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
      await finished()
      return true
    })

  const undo = () =>
    once(async () => {
      const { added, before } = done!
      failed = !(await app.save((d) => undoImport(d, added, before)))
      if (failed) return false
      done = undefined
      undone = true
      await finished()
      return true
    }, true)
</script>

<div class="stack">
  <p>{m.import.explain}</p>
  <p>{m.import.example}</p>
  <pre>{m.import.exampleFile}</pre>
  <details>
    <summary>{m.import.more}</summary>
    <p class="hint">{m.import.columns(headerNames.start.join(', '), headerNames.end.join(', '))}</p>
  </details>
  <label>
    {m.import.choose}
    <!-- Emptied before choosing, not after: the name stays on screen, and the same file can be chosen again. -->
    <input type="file" onclick={(e) => (e.currentTarget.value = '')} onchange={(e) => choose(e.currentTarget)} />
  </label>
  {#if problem || parsed?.unreadable || parsed?.tooMany}
    <p class="wrong" role="alert">
      {problem === 'tooBig' ? m.import.tooBig : parsed?.tooMany ? m.import.tooMany : m.import.unreadable}
    </p>
  {:else if parsed}
    {#if parsed.ambiguous || order}
      <fieldset>
        <legend>{m.import.dateOrder}</legend>
        <div class="buttons">
          <Choice type="radio" name="order" label={m.import.dayFirst} checked={order === 'dmy'} onpick={() => ((order = 'dmy'), (skip = false), (confirmed = []))} />
          <Choice type="radio" name="order" label={m.import.monthFirst} checked={order === 'mdy'} onpick={() => ((order = 'mdy'), (skip = false), (confirmed = []))} />
        </div>
      </fieldset>
    {/if}
    {#if !parsed.ambiguous}
      {#if listed.length}
        <h2>{m.import.problemsTitle}</h2>
        <ul>
          {#each listed as p (p.line)}
            <li>
              {m.import.problem(p.line, m.import.reasons[p.reason ?? 'long'])}
              {#if p.long}
                <br />{line(p.long)}
                {#if mayConfirm(p.long)}
                  <label class="check">
                    <input type="checkbox" checked={confirmed.includes(p.line)} onchange={(e) => allow(p.line, e.currentTarget.checked)} />
                    {m.import.datesRight}
                  </label>
                {/if}
              {/if}
            </li>
          {/each}
        </ul>
        {#if parsed.problems.length && count}
          <label class="check"><input type="checkbox" bind:checked={skip} />{m.import.skipLines}</label>
        {/if}
      {/if}
      {#if parsed.daysLeftOut}<p>{m.import.daysLeftOut(parsed.daysLeftOut)}</p>{/if}
      {#if count}
        <p><b>{m.import.found(count)}</b></p>
        <h2>{m.import.toAdd}</h2>
        <ul>
          {#each parsed.periods as p (p.start)}<li>{line(p)}</li>{/each}
        </ul>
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
  pre {
    margin: 0;
    overflow-x: auto;
    font-size: min(0.875rem, 4.5vw);
  }
  details {
    width: 100%;
  }
  /* Stays a list item, which keeps the arrow that says it opens. */
  summary {
    min-height: 2.75rem;
    padding: 0.7rem 0;
    font-weight: 600;
    cursor: pointer;
  }
  h2 {
    margin: 0;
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
