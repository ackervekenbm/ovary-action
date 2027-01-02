<!-- Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
     SPDX-License-Identifier: AGPL-3.0-or-later -->

<script lang="ts">
  import { tick } from 'svelte'
  import { backupFile, backupNow, changeCode, setUpBackup, type BackupResult } from '#lib/backup/client.ts'
  import { backups } from '#lib/backup/status.svelte.ts'
  import BackupList from '#lib/components/BackupList.svelte'
  import Conflict from '#lib/components/Conflict.svelte'
  import RecoveryCode from '#lib/components/RecoveryCode.svelte'
  import Restore from '#lib/components/Restore.svelte'
  import SettingsPage from '#lib/components/SettingsPage.svelte'
  import { app } from '#lib/data/store.svelte.ts'
  import { finished } from '#lib/finished.svelte.ts'
  import { fmtDate, m } from '#lib/i18n/index.svelte.ts'
  import { once } from '#lib/press.ts'
  import { shareFile } from '#lib/share.ts'

  const status = $derived(backups.status)
  const hasData = $derived(app.doc.periods.length > 0 || Object.keys(app.doc.days).length > 0)
  const canBackUp = $derived(!!status?.code && hasData)
  $effect(() => void backups.refresh())

  let busy = $state<'' | 'now' | 'code'>('')
  let result = $state<BackupResult>()
  let codeResult = $state('')
  let shown = $state(false)
  let asked = $state(false)
  let fileFailed = $state(false)
  let hint = $state<HTMLElement>()

  async function now() {
    busy = 'now'
    result = undefined
    result = await backupNow(true)
    await backups.refresh()
    busy = ''
    await finished()
  }

  // One more tap than opening the page: the code is not on screen for whoever looks over.
  async function show() {
    codeResult = ''
    try {
      await setUpBackup()
      await backups.refresh()
      shown = true
      await finished(m.recovery.shown)
    } catch {
      codeResult = m.recovery.checkFailed
    }
  }

  async function newCode() {
    busy = 'code'
    codeResult = ''
    const done = await changeCode()
    await backups.refresh()
    busy = ''
    asked = false
    if (done === 'done') {
      shown = true
      codeResult = m.recovery.newCodeDone
    } else codeResult = m.backup.result[done]
    await finished()
  }

  // The button just used has gone: what it asks about is read, with the answer just below, where a second tap lands.
  const ask = () =>
    once(async () => {
      asked = true
      await tick()
      hint?.focus()
      return true
    })

  function cancel() {
    asked = false
    void finished()
  }

  async function saveFile() {
    fileFailed = false
    try {
      await shareFile(`ovary-action-${app.today}.ovary-backup`, await backupFile(), 'application/octet-stream')
    } catch {
      fileFailed = true
    }
  }
</script>

<SettingsPage title={m.backup.title}>
  {#if !isSecureContext}<p class="wrong" role="alert">{m.errors.insecure}</p>{/if}
  <p>{m.backup.explain}</p>
  {#if status}
    <p><b>{status.checked ? m.backup.checked(fmtDate(status.checked, 'full')) : m.backup.never}</b></p>
    {#if status.overdue}<p class="wrong">{m.backup.old(status.overdue)}</p>{/if}
  {/if}
  <Conflict />
  {#if canBackUp && !status?.conflict}
    <button type="button" class="pill" disabled={!!busy} onclick={now}>{busy === 'now' ? m.backup.working : m.backup.now}</button>
  {/if}
  <p role="status">{result && !status?.conflict ? m.backup.result[result] : ''}</p>
  {#if canBackUp}
    <p><button type="button" class="ghost" onclick={saveFile}>{m.backup.saveFile}</button></p>
    {#if fileFailed}<p class="wrong" role="alert">{m.backup.result.failed}</p>{/if}
  {/if}
  <BackupList />

  <h2 class="group">{m.recovery.title}</h2>
  {#if shown}
    <!-- A new code starts with showing it. -->
    {#key status?.code}<RecoveryCode />{/key}
  {:else}
    <p>{status?.code && status.confirmed ? m.recovery.confirmed : m.recovery.notConfirmed}</p>
    <button type="button" class="ghost" onclick={show}>{m.recovery.show}</button>
  {/if}
  {#if status?.code}
    <p class="hint" tabindex="-1" bind:this={hint}>{m.recovery.newCodeHint}</p>
    {#if busy === 'code'}
      <p>{m.recovery.making}</p>
    {:else if asked}
      <div class="buttons">
        <button type="button" class="pill" onclick={() => once(async () => (void newCode(), true))}>{m.recovery.newCodeAsk}</button>
        <button type="button" class="ghost" onclick={cancel}>{m.common.cancel}</button>
      </div>
    {:else}
      <button type="button" class="ghost" disabled={!!busy} onclick={ask}>{m.recovery.newCode}</button>
    {/if}
  {/if}
  <p role="status">{codeResult === m.recovery.newCodeDone && status?.confirmed ? '' : codeResult}</p>

  <h2 class="group">{m.restore.title}</h2>
  <Restore />
</SettingsPage>

<style>
  p:empty {
    display: none;
  }
</style>
