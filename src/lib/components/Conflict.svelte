<!-- Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
     SPDX-License-Identifier: AGPL-3.0-or-later -->

<!-- A newer backup from another phone: both sides, then her choice. -->
<script lang="ts">
  import { keepPhone, listBackups, takeBackup, UnreachableError, type Found } from '#lib/backup/client.ts'
  import { backups } from '#lib/backup/status.svelte.ts'
  import { undoReplace } from '#lib/data/db.ts'
  import { overview } from '#lib/data/forms.ts'
  import { app } from '#lib/data/store.svelte.ts'
  import { fmtDate, fmtTime, m } from '#lib/i18n/index.svelte.ts'
  import { once } from '#lib/press.ts'

  let newer = $state.raw<{ found: Found; time: number }>()
  let looked = false
  // The newer backup is there but cannot be read, so keeping this phone is the only way on.
  let unreadable = $state(false)
  let message = $state('')
  let restored = $state(false)

  const conflict = $derived(!!backups.status?.conflict)

  async function look() {
    message = ''
    unreadable = false
    try {
      const found = await takeBackup()
      const [newest] = await listBackups(backups.status!.code!)
      newer = { found, time: newest!.time }
    } catch (e) {
      unreadable = !(e instanceof UnreachableError)
      message = unreadable ? m.restore.damaged : m.backup.result.unreachable
    }
  }
  $effect(() => {
    if (conflict && !looked) {
      looked = true
      void look()
    }
  })

  const sides = $derived(
    newer && [
      { title: m.backup.thisPhone, ...overview(app.doc) },
      { title: m.backup.newer(fmtTime(newer.time)), ...overview(newer.found.doc) },
    ],
  )

  const keep = () =>
    once(async () => {
      const result = await keepPhone()
      message = m.backup.result[result]
      if (result === 'done') [newer, looked] = [undefined, false]
      await backups.refresh()
      return result === 'done'
    })

  const take = () =>
    once(async () => {
      try {
        await app.settled()
        await newer!.found.apply()
      } catch {
        message = m.restore.failed
        return false
      }
      await app.reload()
      await backups.refresh()
      restored = true
      message = m.restore.restored
      return true
    })

  const undo = () =>
    once(async () => {
      try {
        await undoReplace()
      } catch {
        message = m.restore.failed
        return false
      }
      await app.reload()
      restored = false
      message = m.restore.undone
      return true
    }, true)
</script>

{#if conflict}
  <div class="card stack">
    <p><b>{m.backup.result.conflict}</b></p>
    {#if sides}
      {#each sides as side, i (i)}
        <div>
          <h3>{side.title}</h3>
          <p>{m.restore.preview(side.periods, side.entries)}</p>
          {#if side.from}<p>{m.restore.range(fmtDate(side.from, 'full'), fmtDate(side.to!, 'full'))}</p>{/if}
        </div>
      {/each}
      <p>{m.backup.choice}</p>
      <button type="button" class="ghost" onclick={keep}>{m.backup.keepPhone}</button>
      <button type="button" class="ghost" onclick={take}>{m.backup.takeBackup}</button>
    {:else if message}
      <button type="button" class="ghost" onclick={look}>{m.errors.retry}</button>
      {#if unreadable}<button type="button" class="ghost" onclick={keep}>{m.backup.keepPhone}</button>{/if}
    {/if}
  </div>
{/if}
<p role="status">{message}</p>
{#if restored}<button type="button" class="ghost" onclick={undo}>{m.restore.undo}</button>{/if}

<style>
  .card p {
    margin: 0;
  }
  p:empty {
    display: none;
  }
</style>
