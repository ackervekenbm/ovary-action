<!-- Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
     SPDX-License-Identifier: AGPL-3.0-or-later -->

<!-- At most one quiet line on the calendar about her backups. -->
<script lang="ts">
  import { resolve } from '$app/paths'
  import { backups } from '#lib/backup/status.svelte.ts'
  import { datesAfter } from '#lib/data/db.ts'
  import { app } from '#lib/data/store.svelte.ts'
  import { fmtDate, m } from '#lib/i18n/index.svelte.ts'

  // What she logs can settle the future dates.
  $effect(() => {
    void app.doc
    void backups.refresh()
  })

  // The earliest entry after today, as `datesAfter` names them.
  const future = $derived(
    datesAfter(app.doc, app.today)
      .map((d) => d.slice(-10))
      .sort()[0],
  )
  const text = $derived.by(() => {
    const s = backups.status
    if (s?.conflict) return m.backup.result.conflict
    if (future) return m.notice.future(fmtDate(future, 'full'))
    if (s?.overdue) return m.backup.old(s.overdue)
    if (s?.code && !s.confirmed) return m.notice.code
    return ''
  })
</script>

{#if text}
  <p><span>{text}</span><a href={resolve('/settings/backup')}>{m.notice.open}</a></p>
{/if}

<style>
  p {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 0 0.75rem;
    margin: 0.75rem 0;
    padding: 0.5rem 0.875rem 0;
    border: 1px solid var(--line);
    border-radius: 1rem;
    background: var(--surface);
    font-size: 0.875rem;
  }
  a {
    display: inline-flex;
    align-items: center;
    min-height: 2.75rem;
    font-weight: 600;
  }
</style>
