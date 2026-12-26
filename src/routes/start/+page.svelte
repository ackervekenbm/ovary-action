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
  import { m, phoneTexts } from '#lib/i18n/index.svelte.ts'
  import { gate } from '#lib/gate.svelte.ts'
  import { isSafari } from '#lib/start.ts'

  let restoring = $state(false)
  let importing = $state(false)
  let failed = $state(false)
  let busy = $state(false)
  let trouble = $state<'' | 'unreachable' | 'conflict' | 'failed'>('')
  let codeFailed = $state(false)
  let editor = $state<PeriodEditor>()
  let copied = $state<boolean>()
  let notice = $state('')

  const safari = isSafari(navigator.userAgent)
  const address = `${location.origin}${resolve('/')}`
  async function copyAddress() {
    copied = await (navigator.clipboard?.writeText(address).then(
      () => true,
      () => false,
    ) ?? Promise.resolve(false))
  }

  const step = $derived(gate.step)
  const menu = $derived(phoneTexts().start)
  $effect(() => {
    if (gate.step === null) void goto(resolve('/'), { replace: true })
  })
  // The previous step has gone, with the button just used.
  const focus = (node: HTMLElement) => node.focus()

  async function language(code: 'en' | 'pl') {
    notice = ''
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

  // A restored phone has its code already; the first backup need not hold up the start. A file sealed with another
  // code leaves the phone's own one, which still has to be typed.
  async function restored(problem = '') {
    await backups.refresh()
    // Also when the code could not be stored: the start only ends with a stored code that was typed back.
    if (!backups.status?.confirmed) {
      notice = problem
      return gate.go('code')
    }
    void backupNow().then(() => backups.refresh())
    void gate.finish()
  }

  // The first backup. If it does not work, the app says why, once, and goes on with the next tap.
  async function finish() {
    if (busy) return
    busy = true
    const result = await backupNow()
    await backups.refresh()
    busy = false
    if (result !== 'done' && result !== 'notNeeded' && !trouble) trouble = result
    else await gate.finish()
  }
</script>

<svelte:head><title>{m.common.appName}</title></svelte:head>

<!-- Plain http: said before anything is entered. -->
{#if !isSecureContext}<p class="wrong" role="alert">{m.errors.insecure}</p>{/if}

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
  {#if !safari}
    <p>{m.start.openInSafari}</p>
    <p class="address">{address}</p>
    <button type="button" class="pill" onclick={copyAddress}>{m.recovery.copy}</button>
    <p role="status">{copied === undefined ? '' : copied ? m.recovery.copied : m.start.selectAddress}</p>
  {:else}
  <ol>
    <li>
      <p>{m.start.homeShare(menu.menuShare)}</p>
      <svg viewBox="0 0 48 48" width="56" height="56" aria-hidden="true">
        <path d="M16 19h-4v23h24V19h-4M24 30V6M16 13l8-8 8 8" />
      </svg>
    </li>
    <li>
      <p>{m.start.homeAdd(menu.menuRow)}</p>
      <div class="menu" aria-hidden="true">
        <span>{menu.menuRow}</span>
        <svg viewBox="0 0 24 24" width="28" height="28">
          <path d="M7 3h10a4 4 0 0 1 4 4v10a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V7a4 4 0 0 1 4-4zM12 8v8M8 12h8" />
        </svg>
      </div>
    </li>
    <li><p>{m.start.homeOpen}</p></li>
  </ol>
  {/if}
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
  {#if notice}<p class="wrong" role="alert">{notice}</p>{/if}
  <RecoveryCode />
  {#if codeFailed}
    <p class="wrong" role="alert">{m.recovery.checkFailed}</p>
    <button type="button" class="ghost" onclick={makeCode}>{m.errors.retry}</button>
  {/if}
  {#if trouble}
    <p role="status">{trouble === 'unreachable' ? m.recovery.offline : m.backup.result[trouble]}</p>
  {/if}
  <div class="buttons end">
    <!-- Only once the code is typed back, so the user is known to have it. -->
    {#if backups.status?.confirmed}
      <button type="button" class="pill" disabled={busy} onclick={finish}>{busy ? m.backup.working : m.start.finish}</button>
    {/if}
    <button type="button" class="ghost" onclick={() => gate.go('past')}>{m.common.back}</button>
  </div>
{/if}

<style>
  h1 {
    margin-bottom: 0.75rem;
  }
  .stack > button {
    width: 100%;
  }
  .address {
    font-weight: 600;
    overflow-wrap: anywhere;
    user-select: all;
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
