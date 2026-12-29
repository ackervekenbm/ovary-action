<!-- Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
     SPDX-License-Identifier: AGPL-3.0-or-later -->

<!-- Logs the day that was selected when the page opened. It saves as you go. The day is not in the
     address, so it never reaches the server or the history. -->
<script lang="ts">
  import { onDestroy } from 'svelte'
  import { afterNavigate, beforeNavigate, goto } from '$app/navigation'
  import { resolve } from '$app/paths'
  import { shownDay } from '#lib/calendar.ts'
  import Choice from '#lib/components/Choice.svelte'
  import Dialog from '#lib/components/Dialog.svelte'
  import SaveError from '#lib/components/SaveError.svelte'
  import type { DayEntry, Energy } from '#lib/cycle/types.ts'
  import { createDraft } from '#lib/data/draft.svelte.ts'
  import { offersStart, startPeriod } from '#lib/data/periods.ts'
  import { app } from '#lib/data/store.svelte.ts'
  import { finished } from '#lib/finished.svelte.ts'
  import { fmtDate, m } from '#lib/i18n/index.svelte.ts'
  import { loggedRows } from '#lib/logged.ts'
  import { once } from '#lib/press.ts'
  import { holdsText } from '#lib/unsaved.ts'
  import { isGone } from '#lib/wiped.ts'

  // Fixed here: midnight may move the selected day while you write.
  const date = app.selected
  const draft = createDraft(date, app.save)

  const stored = $derived(app.doc.days[date])
  const entry: DayEntry = $derived({ ...stored, ...draft.pending })
  const info = $derived(shownDay(app.analysis, app.doc, date))
  const inPeriod = $derived(info.period === 'logged')
  const bled = $derived(['light', 'medium', 'heavy'].includes(stored?.flow ?? ''))
  // Kept only while the page is open: nothing stored records a "no".
  let declined = $state(false)
  const askable = $derived(offersStart(app.doc, date))
  const offer = $derived(bled && !inPeriod && !declined && askable)

  const title = $derived(
    date === app.today
      ? `${m.common.today}, ${fmtDate(date, 'short')}`
      : fmtDate(date, date.slice(0, 4) === app.today.slice(0, 4) ? 'weekdayDayMonth' : 'full'),
  )

  const keys = <K extends string>(o: Record<K, string>) => Object.keys(o) as K[]
  const energies: Energy[] = [1, 2, 3, 4, 5]

  function toggle<T>(list: T[] | undefined, value: T, on: boolean): T[] {
    const others = (list ?? []).filter((x) => x !== value)
    return on ? [...others, value] : others
  }

  // A note of only spaces and line breaks is not stored; it stays in the field all the same.
  let typed = $state('')
  const note = $derived(entry.note ?? (typed.trim() ? '' : typed))

  let asking = $state(false)
  let removed = $state.raw<DayEntry>()
  // The answer takes the place of the question's button, where a second tap lands.
  const askRemove = () =>
    once(async () => {
      asking = true
      await finished()
      return true
    })
  function cancelRemove() {
    asking = false
    void finished()
  }
  const removeFuture = () =>
    once(async () => {
      const entry = stored!
      if (!(await app.save((d) => void delete d.days[date]))) return false
      removed = entry
      asking = false
      await finished()
      return true
    })
  const putBack = () =>
    once(async () => {
      const entry = removed!
      if (!(await app.save((d) => void (d.days[date] = entry), date))) return false
      removed = undefined
      await finished()
      return true
    }, true)

  let periodHeading = $state<HTMLElement>()
  let startFailed = $state(false)
  const start = () =>
    once(async () => {
      const today = app.today
      const ok = await app.save((d) => startPeriod(d, date, today))
      startFailed = !ok
      // The button just used goes.
      if (ok) periodHeading?.focus()
      return ok
    })
  const decline = () =>
    once(async () => {
      declined = true
      periodHeading?.focus()
      return true
    })

  // One way out at a time: a second tap, or a back gesture meanwhile, must not step back twice.
  let going = false // Done was pressed
  let waiting = false // a leave waits for the save
  let cameFrom = false
  afterNavigate(({ from }) => (cameFrom = !!from?.route.id))
  function back(event: MouseEvent) {
    // The second tap of a double tap would land on "Edit day", which takes this link's place.
    void once(async () => true)
    if (!cameFrom && !waiting) return
    event.preventDefault()
    if (going || waiting) return
    going = true
    history.back()
  }

  // Also what was typed while the first save ran.
  const saveAll = async () => {
    let ok = await draft.flush()
    while (ok && draft.unsaved) ok = await draft.flush()
    return ok
  }
  onDestroy(holdsText(saveAll))

  // Nothing unsaved is left behind silently: leaving waits for the save, and asks if it failed.
  let leaving = false
  // Asked in the app's own words: the browser's question has buttons in the phone's language.
  let confirming = $state(false)
  let leave = false
  let answered = () => {}
  function askLeave(): Promise<boolean> {
    leave = false
    confirming = true
    return new Promise((done) => (answered = () => done(leave)))
  }
  $effect(() => {
    if (!confirming) answered()
  })
  beforeNavigate((nav) => {
    // Coming back shows the day being written.
    app.selected = date
    if (leaving || isGone()) return
    if (waiting) return nav.cancel()
    if (!draft.unsaved) return
    if (nav.willUnload) {
      // A write started now is cut off by the unload, so the browser asks to stay a moment.
      void draft.flush()
      nav.cancel()
      return
    }
    nav.cancel()
    waiting = true
    // A cancelled back gesture is undone by one more step through history; wait for it before going again.
    const restored =
      nav.type === 'popstate' ? new Promise((r) => addEventListener('popstate', r, { once: true })) : undefined
    void Promise.all([saveAll(), restored]).then(async ([ok]) => {
      if (!ok && !(await askLeave())) {
        going = waiting = false
        return
      }
      leaving = true
      if (nav.type === 'popstate') history.go(nav.delta)
      // eslint-disable-next-line svelte/no-navigation-without-resolve -- it is where the navigation was already going
      else void goto(nav.to!.url)
    })
  })
  onDestroy(() => void (leaving || draft.flush()))
</script>

<svelte:head><title>{m.nav.log} · {m.common.appName}</title></svelte:head>
<svelte:window onpagehide={() => void draft.flush()} />
<svelte:document onvisibilitychange={() => void draft.flush()} />

<header>
  <h1>{title}</h1>
  <a href={resolve('/')} onclick={back}>{m.common.done}</a>
</header>

{#if date > app.today}
  <p>{m.log.future}</p>
  <!-- Written while the phone's date was ahead, or the date is wrong now. A restore would refuse it. -->
  {#if stored}
    <div class="stack">
      <p>{m.notice.futureEntry}</p>
      <dl>
        {#each loggedRows(stored, app.doc.settings.showSex) as [label, value] (label)}
          <dt>{label}</dt>
          {#if value}<dd>{value}</dd>{/if}
        {/each}
      </dl>
      {#if asking}
        <p>{m.notice.removeAsk}</p>
        <div class="buttons">
          <button type="button" class="ghost danger" onclick={removeFuture}>{m.common.remove}</button>
          <button type="button" class="ghost" onclick={cancelRemove}>{m.common.cancel}</button>
        </div>
      {:else}
        <button type="button" class="ghost danger" onclick={askRemove}>{m.notice.removeFuture}</button>
      {/if}
    </div>
  {/if}
  <p role="status">{removed ? m.notice.removed : ''}</p>
  {#if removed}<button type="button" class="ghost" onclick={putBack}>{m.common.undo}</button>{/if}
  {#if app.saveError}<SaveError />{/if}
{:else}
  <section class="period">
    <div>
      <h2 bind:this={periodHeading} tabindex="-1">{m.log.periodTitle}</h2>
      {#if info.cycleDay}
        <p>{inPeriod ? m.log.dayOfPeriod(info.cycleDay) : m.log.cycleDay(info.cycleDay)}</p>
      {/if}
    </div>
    <!-- Where the question is not asked, bleeding can still be made a period here. -->
    {#if !inPeriod && !offer && (date === app.today || (bled && !askable))}
      <button type="button" class="pill" onclick={start}>
        {date === app.today ? m.log.startedToday : m.log.periodStarted}
      </button>
    {/if}
  </section>

  <fieldset class="scale">
    <legend>{m.log.flowTitle}</legend>
    <div>
      {#each keys(m.log.flow) as v (v)}
        <Choice
          type="radio"
          name="flow"
          label={m.log.flow[v]}
          checked={entry.flow === v}
          onpick={() => draft.set({ flow: entry.flow === v ? undefined : v })}
        />
      {/each}
    </div>
  </fieldset>
  <!-- Always there, so that the question is announced when it appears. -->
  <div role="status">
    {#if offer}
      <div class="offer">
        <p>{m.log.startOffer}</p>
        <button type="button" class="pill" onclick={start}>{m.log.periodStarted}</button>
        <button type="button" class="ghost" onclick={decline}>{m.log.notPeriod}</button>
      </div>
    {/if}
  </div>

  <fieldset class="chips">
    <legend>{m.log.moodTitle}</legend>
    <div>
      {#each keys(m.log.moods) as v (v)}
        <Choice
          label={m.log.moods[v]}
          checked={!!entry.moods?.includes(v)}
          onpick={(on) => draft.set({ moods: toggle(entry.moods, v, on) })}
        />
      {/each}
    </div>
  </fieldset>

  <fieldset class="scale">
    <legend>{m.log.energyTitle}</legend>
    <div>
      {#each energies as v (v)}
        <Choice
          type="radio"
          name="energy"
          label={m.log.energy[v]}
          checked={entry.energy === v}
          onpick={() => draft.set({ energy: entry.energy === v ? undefined : v })}
        />
      {/each}
    </div>
  </fieldset>

  <fieldset class="chips">
    <legend>{m.log.symptomsTitle}</legend>
    <div>
      {#each keys(m.log.symptoms) as v (v)}
        <Choice
          label={m.log.symptoms[v]}
          checked={!!entry.symptoms?.includes(v)}
          onpick={(on) => draft.set({ symptoms: toggle(entry.symptoms, v, on) })}
        />
      {/each}
      <Choice
        label={m.log.painStoppedMe}
        checked={!!entry.painStoppedMe}
        onpick={(on) => draft.set({ painStoppedMe: on || undefined })}
      />
    </div>
    <!-- Always there, so that the advice is announced when it appears. -->
    <div role="status">
      {#if entry.symptoms?.includes('bleedingAfterSex')}<p>{m.log.afterSexAdvice}</p>{/if}
    </div>
  </fieldset>

  <section class="sex">
    <!-- Without sex there is no pill after it: both go together, so neither counts unseen. -->
    <label class="switch">
      {m.log.sex}
      <input
        type="checkbox"
        role="switch"
        checked={!!entry.unprotectedSex}
        onchange={(e) =>
          draft.set(
            e.currentTarget.checked ? { unprotectedSex: true } : { unprotectedSex: undefined, emergencyPill: undefined },
          )}
      />
    </label>
    {#if entry.unprotectedSex || entry.emergencyPill}
      <p>{m.log.emergencyInfo}</p>
      <div class="row">
        <Choice
          label={m.log.emergencyPill}
          checked={!!entry.emergencyPill}
          onpick={(on) => draft.set({ emergencyPill: on || undefined })}
        />
      </div>
      {#if entry.emergencyPill}<p>{m.log.emergencyAfter}</p>{/if}
    {/if}
  </section>

  <label class="note">
    {m.log.notes}
    <textarea
      rows="4"
      value={note}
      oninput={(e) => draft.type((typed = e.currentTarget.value))}
      onblur={() => void draft.flush()}></textarea>
  </label>

  <p class="hint">{m.log.savedHint}</p>

  <!-- Stays in view, wherever on the page you are. -->
  <div class="state">
    <p role="status">{draft.saved ? m.log.saved : ''}</p>
    {#if (draft.failed && draft.unsaved) || (startFailed && app.saveError)}<SaveError />{/if}
  </div>
{/if}

<Dialog bind:open={confirming} title={m.log.leaveUnsaved}>
  <div class="stack">
    <button type="button" class="pill" onclick={() => (confirming = false)}>{m.log.stay}</button>
    <button type="button" class="ghost danger" onclick={() => ((leave = true), (confirming = false))}>{m.log.leave}</button>
  </div>
</Dialog>

<style>
  header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
  }
  h1 {
    min-width: 0;
    /* Larger text must not break a word in two. */
    font-size: min(1.625rem, 9vw);
  }
  h1::first-letter {
    text-transform: uppercase;
  }
  a {
    display: grid;
    flex: none;
    min-width: 2.75rem;
    min-height: 2.75rem;
    place-items: center end;
    color: var(--accent);
    font-weight: 650;
    text-decoration: none;
  }
  .period {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem 1rem;
    margin-top: 0.75rem;
    padding: 0.625rem 0;
    border-block: 1px solid var(--line);
  }
  .period p {
    margin: 0;
    color: var(--muted);
  }
  .period .pill {
    background: var(--today);
    color: var(--onToday);
  }
  fieldset {
    min-width: 0;
    margin: 0.75rem 0 0;
    padding: 0;
    border: 0;
  }
  legend,
  h2,
  .note {
    font: 700 1.05rem var(--display);
  }
  legend {
    padding: 0;
    margin-bottom: 0.375rem;
  }
  fieldset div {
    display: flex;
    flex-wrap: wrap;
    gap: 0.375rem;
  }
  /* In a list a chip is only as wide as its words; in the two scales they fill the row. */
  .chips div :global(label) {
    flex-grow: 0;
  }
  /* Five side by side on a phone; with larger text or a narrow screen they wrap. */
  .scale div {
    gap: 0.25rem;
  }
  .scale :global(span) {
    padding-inline: 0.4rem;
    font-size: 0.8125rem;
  }
  .offer {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
    margin-top: 0.5rem;
    padding: 0.875rem 1rem;
    border: 2px solid var(--accent);
    border-radius: 1rem;
    background: var(--surface);
  }
  .offer p {
    width: 100%;
    margin: 0;
    font-weight: 600;
  }
  .sex {
    margin-top: 1rem;
    padding: 0.75rem 0;
    border-block: 1px solid var(--line);
  }
  .row {
    display: flex;
  }
  .sex p {
    margin: 0.5rem 0;
  }
  .note {
    display: block;
    margin-top: 0.75rem;
  }
  dt {
    font-weight: 600;
  }
  dd {
    margin: 0 0 0.5rem;
    white-space: pre-wrap;
  }
  textarea {
    display: block;
    width: 100%;
    margin-top: 0.375rem;
    padding: 0.625rem 0.75rem;
    border: 1.5px solid var(--muted);
    border-radius: 0.75rem;
    background: var(--bg);
    color: inherit;
    font: 400 max(1rem, 16px) system-ui, sans-serif;
    resize: vertical;
  }
  .hint {
    color: var(--muted);
    font-size: 0.8125rem;
  }
  .state {
    position: sticky;
    bottom: 0;
    padding-bottom: env(safe-area-inset-bottom);
    background: var(--bg);
    text-align: center;
  }
  .state p {
    margin: 0;
    font-weight: 600;
  }
  .state p:not(:empty) {
    padding: 0.375rem 0;
  }
</style>
