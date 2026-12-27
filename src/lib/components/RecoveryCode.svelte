<!-- Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
     SPDX-License-Identifier: AGPL-3.0-or-later -->

<!-- The code in groups, to keep, and then to type back with the code out of sight. Never put it in an address, a
     title or a log. -->
<script lang="ts">
  import { confirmCode } from '#lib/backup/client.ts'
  import { backups } from '#lib/backup/status.svelte.ts'
  import { finished } from '#lib/finished.svelte.ts'
  import { m } from '#lib/i18n/index.svelte.ts'
  import Icon from './Icon.svelte'

  const id = $props.id()
  let typing = $state(false)
  let typed = $state('')
  let busy = $state(false)
  let copied = $state<boolean>()
  let problem = $state('')

  const code = $derived(backups.status?.code)
  const confirmed = $derived(!!backups.status?.confirmed)

  async function copy() {
    copied = await navigator.clipboard?.writeText(code!).then(
      () => true,
      () => false,
    )
    copied ??= false
  }

  function turn(to: boolean) {
    typing = to
    copied = undefined
    problem = ''
    void finished(to ? '' : m.recovery.shown)
  }

  async function check(event: SubmitEvent) {
    event.preventDefault()
    if (busy || !typed.trim()) return
    busy = true
    problem = ''
    try {
      // It may take some seconds: with a new code, the old backups are removed here.
      if (await confirmCode(typed)) {
        typed = ''
        typing = false
      } else problem = m.recovery.mismatch
    } catch {
      problem = m.recovery.checkFailed
    }
    await backups.refresh()
    busy = false
    await finished()
  }
</script>

{#if code && typing}
  <form onsubmit={check}>
    <label>
      {m.recovery.typeBack}
      <input
        class="field"
        bind:value={typed}
        autocomplete="off"
        autocapitalize="characters"
        spellcheck="false"
        aria-invalid={problem ? 'true' : undefined}
        aria-describedby={id}
      />
    </label>
    <div {id}>
      {#if problem}<p class="wrong" role="alert">{problem}</p>{:else}<p class="hint">{m.recovery.typeHint}</p>{/if}
    </div>
    <button class="pill" disabled={busy || !typed.trim()}>{busy ? m.recovery.checking : m.recovery.check}</button>
    <button type="button" class="quiet" onclick={() => turn(false)}>{m.recovery.show}</button>
  </form>
{:else if code}
  <p class="lead">{m.recovery.explain}</p>
  <div class="box">
    <p class="code">
      {#each code.split('-') as group, i (i)}<span>{group}</span>{/each}
    </p>
    <button type="button" class="quiet copy" onclick={copy}><Icon name="copy" size={20} />{m.recovery.copy}</button>
    <p role="status">{copied === undefined ? '' : copied ? m.recovery.copied : m.recovery.copyFailed}</p>
  </div>
  <p class="lost">{m.recovery.lost}</p>
  <div class="foot">
    {#if confirmed}
      <p role="status"><b>{m.recovery.confirmed}</b></p>
    {:else}
      <button type="button" class="pill" onclick={() => turn(true)}>{m.recovery.saved}</button>
    {/if}
  </div>
{/if}

<style>
  .code {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 0.5rem 1.25rem;
    max-width: 16.5rem;
    margin: 0 auto;
    font: 700 1.375rem/1.3 ui-monospace, monospace;
    letter-spacing: 0.03em;
    user-select: all;
  }
  .copy {
    display: inline-flex;
    align-items: center;
    gap: 0.5rem;
    margin: 0.5rem 0 -0.5rem;
    padding: 0 1rem;
  }
  .lost {
    margin: 1rem 0 0;
  }
  :global(.start) .lost {
    max-width: 21rem;
    margin-inline: auto;
    text-align: center;
    text-wrap: balance;
  }
  form {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
    margin-top: 1.25rem;
  }
  label {
    display: flex;
    flex-direction: column;
    gap: 0.375rem;
    font-weight: 600;
  }
  form p {
    margin: 0 0 0.5rem;
  }
  .foot p {
    margin: 0;
    text-align: center;
  }
  p:empty {
    display: none;
  }
</style>
