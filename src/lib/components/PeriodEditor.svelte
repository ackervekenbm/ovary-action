<!-- Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
     SPDX-License-Identifier: AGPL-3.0-or-later -->

<!-- Every period, also far in the past: add, move, end or remove. Open it with show('all'), show('new')
     or show(start), and the button that was tapped. -->
<script lang="ts">
  import { tick } from 'svelte'
  import { tooOld } from '#lib/cycle/dates.ts'
  import { mayEnd } from '#lib/data/csv.ts'
  import { addPeriod, movePeriod, removePeriod } from '#lib/data/periods.ts'
  import { app } from '#lib/data/store.svelte.ts'
  import { fmtDate, fmtRange, m } from '#lib/i18n/index.svelte.ts'
  import { finished } from '#lib/finished.svelte.ts'
  import { focusCircle, once } from '#lib/press.ts'
  import DateField from './DateField.svelte'
  import Dialog from './Dialog.svelte'
  import SaveError from './SaveError.svelte'

  const id = $props.id()
  let open = $state(false)
  let dialog: Dialog
  let lastInput = $state<HTMLInputElement>()
  let question = $state<HTMLElement>()
  let view = $state<'list' | 'form'>('list')
  let fromList = false
  let editing = $state<string | null>(null)
  let first = $state('')
  let last = $state('')
  let removing = $state(false)
  let wrong = $state('')
  let failed = $state(false)

  const periods = $derived(app.doc.periods.toSorted((a, b) => b.start.localeCompare(a.start)))

  function form(start: string | null) {
    const period = app.doc.periods.find((p) => p.start === start)
    editing = period?.start ?? null
    first = period?.start ?? ''
    last = period?.end ?? ''
    removing = failed = false
    wrong = ''
    view = 'form'
  }

  export function show(target: string, from: EventTarget | null) {
    fromList = target === 'all'
    if (fromList) view = 'list'
    else form(target === 'new' ? null : target)
    opener = from as HTMLElement | null
    open = true
    void focusTitle()
  }

  async function focusTitle() {
    await tick()
    dialog.focusTitle()
  }

  function change(start: string | null) {
    form(start)
    void focusTitle()
  }

  async function done() {
    if (fromList) {
      view = 'list'
      return focusTitle()
    }
    open = false
  }

  // Closing gives the focus back to the button that opened the sheet, unless it has gone with the answer.
  // Passed in, because Safari does not focus a tapped button, so the browser cannot do this itself.
  let opener: HTMLElement | null = null
  let wasOpen = false
  $effect(() => {
    if (open) wasOpen = true
    else if (wasOpen) {
      wasOpen = false
      if (opener?.isConnected) opener.focus({ preventScroll: true })
      else void focusCircle().then(() => finished()) // on first start there is no circle, but a heading
    }
  })

  async function askRemove(ask: boolean) {
    removing = ask
    await tick()
    if (ask) question?.focus()
    else dialog.focusTitle()
    return true
  }

  async function clearLast() {
    last = ''
    await tick()
    lastInput?.focus()
  }

  function check(): string {
    if (!first || tooOld(first)) return m.errors.invalid
    if (first > app.today || last > app.today) return m.periodEditor.inFuture
    if (last && last < first) return m.periodEditor.endBeforeStart
    // "Still going" was said about the first day as it was, so it says nothing about another one.
    const kept = first === editing ? app.doc.periods.find((p) => p.start === first) : undefined
    if (last && !mayEnd(kept ?? { start: first }, last)) return m.errors.invalid
    if (first !== editing && app.doc.periods.some((p) => p.start === first)) return m.periodEditor.startTaken
    return ''
  }

  async function save(event: SubmitEvent) {
    event.preventDefault()
    failed = false
    wrong = check()
    if (wrong) return
    const [start, start2, end, today] = [editing, first, last || undefined, app.today]
    const ok = await app.save((d) => {
      if (!start) return addPeriod(d, { start: start2, end }, today)
      const old = d.periods.find((p) => p.start === start)
      const runningOn = !end && old?.runningOn && old.runningOn >= start2 && old.runningOn <= today ? old.runningOn : undefined
      movePeriod(d, start, { ...old, start: start2, end, runningOn }, today)
    })
    if (ok) done()
    else failed = true
  }

  const remove = () =>
    once(async () => {
      const start = editing!
      failed = !(await app.save((d) => removePeriod(d, start)))
      if (!failed) void done()
      return !failed
    })

  const span = (start: string, end?: string) =>
    end ? fmtRange(start, end, 'full') : `${fmtDate(start, 'full')} · ${m.periodEditor.noEnd}`
</script>

<Dialog bind:this={dialog} bind:open title={view === 'list' ? m.periodEditor.all : editing ? m.periodEditor.edit : m.periodEditor.add}>
  {#if view === 'list'}
    <button type="button" class="pill add" onclick={() => change(null)}>{m.periodEditor.add}</button>
    <ul>
      {#each periods as p (p)}
        <li>
          <span>{span(p.start, p.end)}</span>
          <button type="button" class="ghost" onclick={() => change(p.start)}>
            {m.common.edit}<span class="sr">: {span(p.start, p.end)}</span>
          </button>
        </li>
      {/each}
    </ul>
  {:else}
    <form onsubmit={save} novalidate>
      <label>
        {m.periodEditor.firstDay}
        <DateField max={app.today} bind:value={first} aria-invalid={!!wrong} aria-describedby={wrong ? id : undefined} />
      </label>
      <label>
        {m.periodEditor.lastDay}
        <DateField max={app.today} bind:value={last} bind:element={lastInput} aria-invalid={!!wrong} />
      </label>
      {#if last}
        <button type="button" class="ghost" onclick={clearLast}>{m.periodEditor.noEnd}</button>
      {:else}
        <p>{m.periodEditor.noEnd}</p>
      {/if}
      {#if wrong}<p {id} class="wrong" role="alert">{wrong}</p>{/if}
      {#if failed}<SaveError />{/if}
      <div>
        <button class="pill">{m.common.save}</button>
        <button type="button" class="ghost" onclick={done}>{m.common.cancel}</button>
      </div>
      {#if editing}
        {#if removing}
          <p bind:this={question} tabindex="-1">{m.periodEditor.removeAsk}</p>
          <div>
            <button type="button" class="ghost danger" onclick={remove}>{m.common.remove}</button>
            <button type="button" class="ghost" onclick={() => askRemove(false)}>{m.common.cancel}</button>
          </div>
        {:else}
          <button type="button" class="ghost danger" onclick={() => once(() => askRemove(true))}>{m.common.remove}</button>
        {/if}
      {/if}
    </form>
  {/if}
</Dialog>

<style>
  .add {
    margin-top: 0.75rem;
  }
  ul {
    margin: 0.5rem 0 0;
    padding: 0;
    list-style: none;
  }
  li {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
    padding: 0.5rem 0;
    border-bottom: 1px solid var(--line);
  }
  form {
    display: flex;
    flex-direction: column;
    align-items: start;
    gap: 0.75rem;
    margin-top: 0.75rem;
  }
  label {
    display: flex;
    flex-direction: column;
    width: 100%;
    gap: 0.25rem;
    font-weight: 600;
  }
  p {
    margin: 0;
  }
  .wrong {
    color: var(--danger);
    font-weight: 600;
  }
  div {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
  }
  .danger {
    border-color: var(--danger);
    color: var(--danger);
  }
</style>
