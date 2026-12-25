<!-- Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
     SPDX-License-Identifier: AGPL-3.0-or-later -->

<!-- First start: language, the home screen, new or restore, past periods, the recovery code. -->
<script lang="ts">
  import { goto } from '$app/navigation'
  import { resolve } from '$app/paths'
  import { backupNow, setUpBackup } from '#lib/backup/client.ts'
  import { backups } from '#lib/backup/status.svelte.ts'
  import Import from '#lib/components/Import.svelte'
  import PeriodEditor from '#lib/components/PeriodEditor.svelte'
  import RecoveryCode from '#lib/components/RecoveryCode.svelte'
  import Restore from '#lib/components/Restore.svelte'
  import SaveError from '#lib/components/SaveError.svelte'
  import { app } from '#lib/data/store.svelte.ts'
  import { m } from '#lib/i18n/index.svelte.ts'
  import { gate } from '#lib/gate.svelte.ts'

  let restoring = $state(false)
  let importing = $state(false)
  let failed = $state(false)
  let busy = $state(false)
  let offline = $state(false)
  let codeFailed = $state(false)
  let editor = $state<PeriodEditor>()

  const step = $derived(gate.step)
  $effect(() => {
    if (gate.step === null) void goto(resolve('/'), { replaceState: true })
  })
  // The step she came from has gone, with the button she used.
  const focus = (node: HTMLElement) => node.focus()

  async function language(code: 'en' | 'pl') {
    failed = !(await app.save((d) => void (d.settings.language = code)))
    if (!failed) gate.go(gate.blocked ? 'home' : 'how')
  }

  async function makeCode() {
    codeFailed = false
    try {
      await setUpBackup()
      await backups.refresh()
    } catch {
      codeFailed = true
    }
  }
  $effect(() => {
    if (step === 'code') void makeCode()
  })

  // A restored phone has its code already; the first backup need not hold her up.
  function restored() {
    void backupNow().then(() => backups.refresh())
    void gate.finish()
  }

  // The first backup. If the server cannot be reached, she is told and goes on.
  async function finish() {
    if (busy) return
    busy = true
    const result = await backupNow()
    await backups.refresh()
    busy = false
    if (result === 'unreachable' && !offline) offline = true
    else await gate.finish()
  }
</script>

<svelte:head><title>{m.common.appName}</title></svelte:head>

{#if step === 'language'}
  <h1 tabindex="-1" {@attach focus}>{m.common.appName}</h1>
  <p>{m.start.welcome}</p>
  <h2>{m.start.chooseLanguage}</h2>
  <div class="stack">
    <button type="button" class="pill" lang="en" onclick={() => language('en')}>English</button>
    <button type="button" class="pill" lang="pl" onclick={() => language('pl')}>Polski</button>
  </div>
  {#if failed}<SaveError />{/if}
{:else if step === 'home'}
  <h1 tabindex="-1" {@attach focus}>{m.start.homeTitle}</h1>
  <p>{m.start.homeWhy}</p>
  <ol>
    <li>
      <p>{m.start.homeShare}</p>
      <svg viewBox="0 0 48 48" width="56" height="56" aria-hidden="true">
        <path d="M16 19h-4v23h24V19h-4M24 30V6M16 13l8-8 8 8" />
      </svg>
    </li>
    <li>
      <p>{m.start.homeAdd}</p>
      <div class="menu" aria-hidden="true">
        <span>{m.start.menuRow}</span>
        <svg viewBox="0 0 24 24" width="28" height="28">
          <path d="M7 3h10a4 4 0 0 1 4 4v10a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V7a4 4 0 0 1 4-4zM12 8v8M8 12h8" />
        </svg>
      </div>
    </li>
    <li><p>{m.start.homeOpen}</p></li>
  </ol>
  <button type="button" class="ghost" onclick={() => gate.go('language')}>{m.common.back}</button>
{:else if step === 'how'}
  <h1 tabindex="-1" {@attach focus}>{m.start.howTitle}</h1>
  {#if restoring}
    <Restore onrestored={restored} />
    <p><button type="button" class="ghost" onclick={() => (restoring = false)}>{m.common.back}</button></p>
  {:else}
    <div class="stack">
      <button type="button" class="pill" onclick={() => gate.go('past')}>{m.start.fresh}</button>
      <button type="button" class="ghost" onclick={() => (restoring = true)}>{m.start.restore}</button>
      <button type="button" class="ghost" onclick={() => gate.go('language')}>{m.common.back}</button>
    </div>
  {/if}
{:else if step === 'past'}
  <h1 tabindex="-1" {@attach focus}>{m.start.pastTitle}</h1>
  <p>{m.start.pastHint}</p>
  <p role="status">{app.doc.periods.length ? m.import.found(app.doc.periods.length) : ''}</p>
  <div class="stack">
    <button type="button" class="ghost" onclick={(e) => editor!.show(app.doc.periods.length ? 'all' : 'new', e.currentTarget)}>
      {m.start.tapIn}
    </button>
    <button type="button" class="ghost" aria-expanded={importing} onclick={() => (importing = !importing)}>
      {m.start.importFile}
    </button>
  </div>
  {#if importing}<Import />{/if}
  <div class="buttons end">
    <button type="button" class="pill" onclick={() => gate.go('code')}>
      {app.doc.periods.length ? m.common.next : m.common.skip}
    </button>
    <button type="button" class="ghost" onclick={() => gate.go('how')}>{m.common.back}</button>
  </div>
  <PeriodEditor bind:this={editor} />
{:else if step === 'code'}
  <h1 tabindex="-1" {@attach focus}>{m.recovery.title}</h1>
  <RecoveryCode />
  {#if codeFailed}
    <p class="wrong" role="alert">{m.recovery.checkFailed}</p>
    <button type="button" class="ghost" onclick={makeCode}>{m.errors.retry}</button>
  {/if}
  {#if offline}
    <p role="status">{m.recovery.offline}</p>
  {/if}
  <div class="buttons end">
    <button type="button" class="pill" disabled={busy} onclick={finish}>
      {busy ? m.backup.working : offline ? m.start.finish : backups.status?.confirmed ? m.common.next : m.common.skip}
    </button>
    <button type="button" class="ghost" onclick={() => gate.go('past')}>{m.common.back}</button>
  </div>
{/if}

<style>
  h1 {
    margin-bottom: 0.75rem;
  }
  /* Focused only so that a screen reader starts at the new step. */
  h1:focus {
    outline: none;
  }
  .end {
    margin-top: 1.5rem;
  }
  ol {
    padding-left: 1.25rem;
  }
  li {
    margin-bottom: 1rem;
  }
  li p {
    margin: 0 0 0.5rem;
  }
  svg {
    fill: none;
    stroke: var(--accent);
    stroke-width: 2.5;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .menu svg {
    stroke-width: 2;
  }
  .menu {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
    max-width: 18rem;
    padding: 0.75rem 1rem;
    border: 1.5px solid var(--line);
    border-radius: 0.875rem;
    background: var(--surface);
    font-weight: 600;
  }
  p:empty {
    display: none;
  }
</style>
