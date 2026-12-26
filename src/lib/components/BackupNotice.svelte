<!-- Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
     SPDX-License-Identifier: AGPL-3.0-or-later -->

<!-- At most one quiet line on the calendar about her backups. -->
<script lang="ts">
  import { goto } from '$app/navigation'
  import { resolve } from '$app/paths'
  import { backups } from '#lib/backup/status.svelte.ts'
  import { datesAfter } from '#lib/data/db.ts'
  import { app } from '#lib/data/store.svelte.ts'
  import { fmtDate, m } from '#lib/i18n/index.svelte.ts'

  let { onperiods }: { onperiods: (target: string, from: EventTarget | null) => void } = $props()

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
  const toDay = $derived(!!future && !backups.status?.conflict)
  // A period's date is put right in the editor, a day's entry on the day.
  function openDay(from: EventTarget | null) {
    const period = app.doc.periods.find((p) => [p.start, p.end, p.runningOn].includes(future))
    if (period) return onperiods(period.start, from)
    app.selected = future!
    void goto(resolve('/log'))
  }

  const text = $derived.by(() => {
    const s = backups.status
    if (s?.conflict) return m.backup.result.conflict
    if (future) return m.notice.future(fmtDate(future, 'full'))
    if (s?.failed) return m.backup.result.failed
    if (s?.overdue) return m.backup.old(s.overdue)
    if (s?.code && !s.confirmed) return m.notice.code
    return ''
  })
</script>

{#if text}
  <p>
    <span>{text}</span>
    {#if toDay}
      <button type="button" onclick={(e) => openDay(e.currentTarget)}>{m.notice.openDay}</button>
    {:else}
      <a href={resolve('/settings/backup')}>{m.notice.open}</a>
    {/if}
  </p>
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
  a,
  button {
    display: inline-flex;
    align-items: center;
    min-height: 2.75rem;
    font-weight: 600;
  }
  button {
    color: var(--accent);
    text-decoration: underline;
  }
</style>
