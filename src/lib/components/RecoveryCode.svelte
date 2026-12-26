<!-- Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
     SPDX-License-Identifier: AGPL-3.0-or-later -->

<!-- The code in groups, to copy and to type back. Never put it in an address, a title or a log. -->
<script lang="ts">
  import { confirmCode } from '#lib/backup/client.ts'
  import { backups } from '#lib/backup/status.svelte.ts'
  import { finished } from '#lib/finished.svelte.ts'
  import { m } from '#lib/i18n/index.svelte.ts'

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

  async function check(event: SubmitEvent) {
    event.preventDefault()
    if (busy) return
    busy = true
    problem = ''
    try {
      // It may take some seconds: with a new code, the old backups are removed here.
      if (await confirmCode(typed)) typed = ''
      else problem = m.recovery.mismatch
    } catch {
      problem = m.recovery.checkFailed
    }
    await backups.refresh()
    busy = false
    await finished()
  }
</script>

{#if code}
  <div class="stack">
    <p>{m.recovery.explain}</p>
    <p class="wrong">{m.recovery.lost}</p>
    <p class="code">
      {#each code.split('-') as group, i (i)}<span>{group}</span>{/each}
    </p>
    <button type="button" class="ghost" onclick={copy}>{m.recovery.copy}</button>
    <p role="status">{copied === undefined ? '' : copied ? m.recovery.copied : m.recovery.copyFailed}</p>
    <form class="stack" onsubmit={check}>
      <label>
        {m.recovery.typeBack}
        <input class="field" bind:value={typed} autocomplete="off" autocapitalize="characters" spellcheck="false" />
      </label>
      {#if problem}<p class="wrong" role="alert">{problem}</p>{/if}
      <button class="pill" disabled={busy || !typed.trim()}>{busy ? m.recovery.checking : m.recovery.check}</button>
    </form>
    <p role="status"><b>{confirmed ? m.recovery.confirmed : m.recovery.notConfirmed}</b></p>
  </div>
{/if}

<style>
  .code {
    display: flex;
    flex-wrap: wrap;
    gap: 0.375rem 0.75rem;
    font: 700 1.25rem ui-monospace, monospace;
    user-select: all;
  }
  form {
    width: 100%;
    margin: 0;
  }
  p:empty {
    display: none;
  }
</style>
