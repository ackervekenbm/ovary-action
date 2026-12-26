<!-- Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
     SPDX-License-Identifier: AGPL-3.0-or-later -->

<!-- When the backups on the server were made. Only to look at: restoring asks for the code. -->
<script lang="ts">
  import { listBackups, NotFoundError, type Version } from '#lib/backup/client.ts'
  import { backups } from '#lib/backup/status.svelte.ts'
  import { fmtTime, m } from '#lib/i18n/index.svelte.ts'

  const FEW = 5

  let versions = $state.raw<Version[]>([])
  let failed = $state(false)
  let all = $state(false)

  // The status is a new object after everything that can change the list, so this runs again then.
  $effect(() => {
    const code = backups.status?.code
    if (!code) return void (versions = [])
    let left = false
    listBackups(code)
      .catch((e: unknown) => {
        if (e instanceof NotFoundError) return []
        throw e
      })
      .then(
        (list) => {
          if (!left) [versions, failed] = [list, false]
        },
        () => {
          if (!left) [versions, failed] = [[], true]
        },
      )
    return () => (left = true)
  })
</script>

{#if failed}
  <p class="hint">{m.backup.listFailed}</p>
{:else if versions.length}
  <h2 class="group">{m.backup.list(versions.length)}</h2>
  <ul class="rows" id="backups">
    {#each all ? versions : versions.slice(0, FEW) as v (v.id)}<li>{fmtTime(v.time)}</li>{/each}
  </ul>
  {#if versions.length > FEW}
    <button type="button" class="more" aria-expanded={all} aria-controls="backups" onclick={() => (all = !all)}>
      {all ? m.backup.listFewer : m.backup.listAll}
    </button>
  {/if}
{/if}

<style>
  li {
    padding: 0.625rem 0;
  }
  .more {
    color: var(--accent);
    font-weight: 600;
  }
</style>
