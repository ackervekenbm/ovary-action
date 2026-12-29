<!-- Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
     SPDX-License-Identifier: AGPL-3.0-or-later -->

<script lang="ts">
  import { tick } from 'svelte'
  import DateField from '#lib/components/DateField.svelte'
  import SaveError from '#lib/components/SaveError.svelte'
  import SettingsPage from '#lib/components/SettingsPage.svelte'
  import type { Pause, PauseReason } from '#lib/cycle/types.ts'
  import { endPause, openPause, pauseProblem } from '#lib/data/forms.ts'
  import { app } from '#lib/data/store.svelte.ts'
  import { finished } from '#lib/finished.svelte.ts'
  import { fmtDate, fmtRange, m } from '#lib/i18n/index.svelte.ts'
  import { once } from '#lib/press.ts'

  // The first day of the pause being changed, '' for a new one, null when the form is closed.
  let editing = $state<string | null>(null)
  let reason = $state<PauseReason>('none')
  let from = $state('')
  let to = $state('')
  let wrong = $state('')
  let failed = $state(false)
  let removing = $state('')
  let question = $state<HTMLElement>()
  let first = $state<HTMLElement>()
  let lastInput = $state<HTMLInputElement>()
  const id = $props.id()

  const pauses = $derived(app.doc.pauses.toSorted((a, b) => b.from.localeCompare(a.from)))
  // Only a pause with a reason starts the history again.
  const effect = (r: PauseReason) => (r === 'none' ? m.pause.keeps : m.pause.restarts)
  const current = $derived(openPause(app.doc, app.today))
  const span = (p: Pause) =>
    p.to ? fmtRange(p.from, p.to, 'full') : `${fmtDate(p.from, 'full')} · ${m.pause.noEnd}`

  async function form(p?: Pause) {
    editing = p?.from ?? ''
    reason = p?.reason ?? 'none'
    from = p?.from ?? app.today
    to = p?.to ?? ''
    wrong = removing = ''
    failed = false
    await tick()
    first?.focus()
  }

  // The focus can scroll the page, and bring another row under the second tap of a double tap.
  const askRemove = (start: string) =>
    once(async () => {
      removing = start
      await tick()
      question?.focus()
      return true
    })

  function cancel() {
    editing = null
    removing = ''
    void finished()
  }

  async function clearLast() {
    to = ''
    await tick()
    lastInput?.focus()
  }

  function save(event: SubmitEvent) {
    event.preventDefault()
    void once(async () => {
      const [old, today] = [editing, app.today]
      const next: Pause = { from, to: to || undefined, reason }
      const index = app.doc.pauses.findIndex((p) => p.from === old)
      const problem = pauseProblem(app.doc.pauses, next, index, today)
      wrong = problem ? m.pause.problem[problem] : ''
      if (problem) return false
      failed = !(await app.save((d) => {
        const at = d.pauses.findIndex((p) => p.from === old)
        if (at < 0) d.pauses.push(next)
        else d.pauses[at] = next
      }))
      if (!failed) {
        editing = null
        await finished(m.log.saved)
      }
      return !failed
    })
  }

  const remove = (start: string) =>
    once(async () => {
      failed = !(await app.save((d) => void (d.pauses = d.pauses.filter((p) => p.from !== start))))
      if (!failed) {
        removing = ''
        await finished(m.log.saved)
      }
      return !failed
    })

  const end = () =>
    once(async () => {
      const [start, today] = [current!.from, app.today]
      failed = !(await app.save((d) => endPause(d, start, today)))
      if (!failed) await finished(m.log.saved)
      return !failed
    })
</script>

<SettingsPage title={m.settings.pause}>
  <p>{m.pause.explain}</p>
  {#if failed}<SaveError />{/if}

  {#if current && editing === null}
    <button type="button" class="pill end" onclick={end}>{m.pause.end}</button>
  {/if}

  {#if !pauses.length}<p>{m.pause.none}</p>{/if}
  <ul class="rows">
    {#each pauses as p (p)}
      <li>
        <div class="row">
          <span>{m.pause.reasons[p.reason]}<br /><span class="hint">{span(p)}. {effect(p.reason)}</span></span>
          <span class="buttons">
            <button type="button" class="ghost" onclick={() => form(p)}>{m.common.edit}<span class="sr">: {span(p)}</span></button>
            <button type="button" class="ghost danger" onclick={() => askRemove(p.from)}>
              {m.common.remove}<span class="sr">: {span(p)}</span>
            </button>
          </span>
        </div>
        {#if removing === p.from}
          <div class="card stack">
            <p bind:this={question} tabindex="-1">{m.pause.removeAsk}</p>
            <div class="buttons">
              <button type="button" class="ghost danger" onclick={() => remove(p.from)}>{m.common.remove}</button>
              <button type="button" class="ghost" onclick={cancel}>{m.common.cancel}</button>
            </div>
          </div>
        {/if}
      </li>
    {/each}
  </ul>

  {#if editing === null}
    <p><button type="button" class="ghost" onclick={() => form()}>{m.pause.add}</button></p>
  {:else}
    <form class="stack" onsubmit={save} novalidate>
      <label>
        {m.pause.reason}
        <select class="field" bind:value={reason} bind:this={first}>
          {#each Object.entries(m.pause.reasons) as [value, label] (value)}<option {value}>{label}</option>{/each}
        </select>
      </label>
      <p class="hint" role="status">{effect(reason)}</p>
      <label>
        {m.pause.from}
        <DateField max={app.today} bind:value={from} aria-invalid={!!wrong} aria-describedby={wrong ? id : undefined} />
      </label>
      <label>
        {m.pause.to}
        <DateField min={from} bind:value={to} bind:element={lastInput} aria-invalid={!!wrong} />
      </label>
      {#if to}<button type="button" class="ghost" onclick={clearLast}>{m.pause.noEnd}</button>{/if}
      {#if wrong}<p {id} class="wrong" role="alert">{wrong}</p>{/if}
      <div class="buttons">
        <button class="pill">{editing ? m.common.save : m.pause.start}</button>
        <button type="button" class="ghost" onclick={cancel}>{m.common.cancel}</button>
      </div>
    </form>
  {/if}
</SettingsPage>

<style>
  .end {
    margin-bottom: 0.75rem;
  }
</style>
