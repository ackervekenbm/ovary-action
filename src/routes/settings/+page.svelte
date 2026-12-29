<!-- Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
     SPDX-License-Identifier: AGPL-3.0-or-later -->

<script lang="ts">
  import { resolve } from '$app/paths'
  import DateField from '#lib/components/DateField.svelte'
  import SaveError from '#lib/components/SaveError.svelte'
  import { backups } from '#lib/backup/status.svelte.ts'
  import type { BirthControl, Doc, Settings } from '#lib/cycle/types.ts'
  import { endPause, openPause, parseNumber, pastPill, pauseProblem, yearRange } from '#lib/data/forms.ts'
  import { app } from '#lib/data/store.svelte.ts'
  import { finished } from '#lib/finished.svelte.ts'
  import { detectLanguage, fmtDate, m } from '#lib/i18n/index.svelte.ts'
  import { once } from '#lib/press.ts'
  import { themes } from '#lib/themes/index.ts'

  const settings = $derived(app.doc.settings)
  const pause = $derived(openPause(app.doc, app.today))
  const status = $derived(backups.status)
  const language = $derived(settings.language ?? detectLanguage(navigator.languages))
  $effect(() => void backups.refresh())

  let failed = $state(false)
  const save = async (change: (doc: Doc) => void) => {
    const ok = await app.save(change)
    failed = !ok
    return ok
  }
  const set = <K extends keyof Settings>(key: K, value: Settings[K]) => save((d) => void (d.settings[key] = value))

  // Not stored: the control goes back, so that it shows what is true and can be tried again.
  async function pick<K extends keyof Settings>(select: HTMLSelectElement, key: K, value: Settings[K], was: () => string) {
    if (!(await set(key, value))) select.value = was()
  }

  // An invalid value is not stored; it stays in the field with the reason.
  let bad = $state({ birthYear: false, typicalCycle: false })
  async function number(key: 'birthYear' | 'typicalCycle', input: HTMLInputElement) {
    const [min, max] = key === 'birthYear' ? yearRange(app.today) : [15, 90]
    // A number field reports text it cannot read as empty, which must not clear what is stored.
    const value = input.validity.badInput ? null : parseNumber(input.value, min, max)
    bad[key] = value === null
    if (value !== null && !(await set(key, value))) input.value = String(settings[key] ?? '')
  }

  // Asked after a change of birth control, about the pause that goes with it.
  let question = $state<'' | 'offer' | 'end' | 'past'>('')
  const past = $derived(pastPill(app.doc, app.today))
  let from = $state(app.today)
  // The choice that waits for the answer about the past: until then it stays "Hormonal".
  let chosen: BirthControl | undefined
  let wrong = $state('')

  async function birthControl(select: HTMLSelectElement) {
    const value = select.value as BirthControl | ''
    const stopping = settings.birthControl === 'hormonal'
    question = wrong = ''
    if (value !== 'hormonal' && stopping && past) {
      select.value = 'hormonal'
      chosen = value || undefined
      // Empty: only the user knows the first day.
      from = ''
      question = 'past'
      return
    }
    if (!(await set('birthControl', value || undefined))) return void (select.value = settings.birthControl ?? '')
    if (value === 'hormonal' && !pause) {
      from = app.today
      question = 'offer'
    } else if (value !== 'hormonal' && pause?.reason === 'hormonal') question = 'end'
  }

  const startPause = (first: string, to?: string) =>
    once(async () => {
      const next = { from: first, ...(to && { to }), reason: 'hormonal' as const }
      const problem = pauseProblem(app.doc.pauses, next, -1, app.today)
      wrong = problem ? m.pause.problem[problem] : ''
      const answered = question === 'past'
      const ok =
        !problem &&
        (await save((d) => {
          d.pauses.push(next)
          if (answered) d.settings.birthControl = chosen
        }))
      if (!ok) return false
      question = ''
      await finished(m.log.saved)
      return true
    })
  const stopPause = () =>
    once(async () => {
      const [start, today] = [pause!.from, app.today]
      if (!(await save((d) => endPause(d, start, today)))) return false
      question = ''
      await finished(m.log.saved)
      return true
    })

  function notNow() {
    question = ''
    void finished()
  }

  const id = $props.id()
  const recovery = $derived(status?.code && status.confirmed ? m.recovery.confirmed : m.recovery.notConfirmed)
</script>

<svelte:head><title>{m.settings.title} · {m.common.appName}</title></svelte:head>

{#snippet link(route: '/settings/pause' | '/settings/backup' | '/settings/import' | '/settings/export' | '/settings/delete' | '/about', label: string, value: string, danger = false)}
  <li>
    <a class={['row', danger && 'wrong']} href={resolve(route)}>{label}<span class="value">{value}</span></a>
  </li>
{/snippet}

{#snippet toggle(label: string, checked: boolean, change: (on: boolean) => Promise<boolean>)}
  <li>
    <label class="switch row">
      {label}
      <input type="checkbox" role="switch" {checked} onchange={async ({ currentTarget: input }) => {
          if (!(await change(input.checked))) input.checked = checked
        }} />
    </label>
  </li>
{/snippet}

<h1>{m.settings.title}</h1>
{#if failed}<div class="failed"><SaveError text={m.recovery.checkFailed} /></div>{/if}

<h2 class="group">{m.settings.predictions}</h2>
<ul class="rows">
  {@render link('/settings/pause', m.settings.pause, pause ? m.pause.reasons[pause.reason] : m.settings.pauseHint)}
  <li>
    <label class="row">
      {m.settings.birthControlTitle}
      <select class="field" value={settings.birthControl ?? ''} onchange={(e) => birthControl(e.currentTarget)}>
        <option value="">{m.settings.notSet}</option>
        {#each Object.entries(m.settings.birthControl) as [value, label] (value)}<option {value}>{label}</option>{/each}
      </select>
    </label>
    <div role="status">
      {#if question === 'offer'}
        <div class="card stack">
          <p>{m.pause.offer}</p>
          <p class="hint">{m.pause.restarts}</p>
          <label>{m.pause.fromToday}<DateField max={app.today} bind:value={from} aria-invalid={!!wrong} aria-describedby={wrong ? id : undefined} /></label>
          {#if wrong}<p {id} class="wrong" role="alert">{wrong}</p>{/if}
          <div class="buttons">
            <button type="button" class="pill" onclick={() => startPause(from)}>{m.pause.start}</button>
            <button type="button" class="ghost" onclick={notNow}>{m.pause.notNow}</button>
          </div>
        </div>
      {:else if question === 'past' && past}
        <div class="card stack">
          <p>{m.pause.askPast}</p>
          <p class="hint">{m.pause.restarts}</p>
          <label>{m.pause.fromToday}<DateField max={past.to} bind:value={from} aria-invalid={!!wrong} aria-describedby={wrong ? id : undefined} /></label>
          {#if wrong}<p {id} class="wrong" role="alert">{wrong}</p>{/if}
          <button type="button" class="ghost" onclick={() => startPause(past.first, past.to)}>
            {(past.afterPause ? m.pause.fromLastPause : m.pause.fromFirstPeriod)(fmtDate(past.first, 'full'))}
          </button>
          <div class="buttons">
            <button type="button" class="pill" onclick={() => startPause(from, past.to)}>{m.common.save}</button>
            <button type="button" class="ghost" onclick={notNow}>{m.pause.notNow}</button>
          </div>
        </div>
      {:else if question === 'end' && pause}
        <div class="card stack">
          <p>{m.pause.reasons[pause.reason]}: {fmtDate(pause.from, 'full')}</p>
          <div class="buttons">
            <button type="button" class="pill" onclick={stopPause}>{m.pause.end}</button>
            <button type="button" class="ghost" onclick={notNow}>{m.pause.notNow}</button>
          </div>
        </div>
      {/if}
    </div>
  </li>
  {#each [['birthYear', m.settings.birthYear, m.settings.birthYearHint, m.settings.birthYearBad], ['typicalCycle', m.settings.typicalCycle, m.settings.typicalCycleHint, m.settings.typicalCycleBad]] as const as [key, label, hint, reason] (key)}
    <li>
      <label class="row">
        <span class="words">{label}<br /><span class="hint">{hint}</span></span>
        <input
          class="field number"
          type="number"
          inputmode="numeric"
          placeholder={m.settings.notSet}
          value={settings[key] ?? ''}
          aria-invalid={bad[key]}
          aria-describedby={bad[key] ? `${id}-${key}` : undefined}
          onchange={(e) => number(key, e.currentTarget)}
        />
      </label>
      {#if bad[key]}<p id="{id}-{key}" class="wrong" role="alert">{reason}</p>{/if}
    </li>
  {/each}
  {@render toggle(m.settings.showFertile, settings.showFertile, (on) => set('showFertile', on))}
</ul>

<h2 class="group">{m.settings.calendar}</h2>
<ul class="rows">
  <li>
    <label class="row">
      {m.settings.weekStart}
      <select class="field" value={String(settings.weekStart)} onchange={({ currentTarget: s }) => pick(s, 'weekStart', s.value === '1' ? 1 : 0, () => String(settings.weekStart))}>
        <option value="0">{m.settings.sunday}</option>
        <option value="1">{m.settings.monday}</option>
      </select>
    </label>
  </li>
  {@render toggle(m.settings.showPossible, settings.showPossible, (on) => set('showPossible', on))}
  {@render toggle(m.settings.showSex, settings.showSex, (on) => set('showSex', on))}
</ul>

<h2 class="group">{m.settings.appearance}</h2>
<ul class="rows">
  <li>
    <label class="row">
      {m.settings.language}
      <select class="field" value={language} onchange={({ currentTarget: s }) => pick(s, 'language', s.value as 'en' | 'pl', () => language)}>
        <option value="en" lang="en">{m.settings.english}</option>
        <option value="pl" lang="pl">{m.settings.polish}</option>
      </select>
    </label>
  </li>
  <li>
    <label class="row">
      {m.settings.theme}
      <select class="field" value={settings.theme} onchange={({ currentTarget: s }) => pick(s, 'theme', s.value, () => settings.theme)}>
        <option value="seasons">{m.settings.followSeasons}</option>
        {#each themes as theme (theme.id)}<option value={theme.id}>{theme.name[language]}</option>{/each}
      </select>
    </label>
  </li>
</ul>

<h2 class="group">{m.settings.data}</h2>
<ul class="rows">
  {@render link('/settings/backup', m.settings.backup, status?.checked ? m.backup.checked(fmtDate(status.checked, 'short')) : m.backup.never)}
  {@render link('/settings/backup', m.settings.recoveryCode, recovery)}
  {@render link('/settings/import', m.settings.import, m.settings.importHint)}
  {@render link('/settings/export', m.settings.export, m.settings.exportHint)}
  {@render link('/settings/delete', m.settings.delete, m.settings.deleteHint, true)}
  {@render link('/about', m.settings.about, '')}
</ul>
<p class="hint">{m.settings.footer}</p>

<style>
  /* In view wherever on the page the control is. */
  .failed {
    position: sticky;
    top: 0;
    z-index: 1;
    /* Clear of the clock when the page is scrolled. */
    padding: calc(0.5rem + env(safe-area-inset-top)) 0 0.5rem;
    border-bottom: 1px solid var(--line);
    background: var(--bg);
  }
  .words {
    flex: 1 1 9rem;
  }
  .number {
    width: 8rem;
    margin-left: auto;
  }
  p.wrong {
    margin: 0 0 0.5rem;
  }
  .card {
    margin-bottom: 0.75rem;
  }
  select {
    margin-left: auto;
  }
</style>
