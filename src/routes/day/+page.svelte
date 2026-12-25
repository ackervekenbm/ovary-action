<!-- Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
     SPDX-License-Identifier: AGPL-3.0-or-later -->

<!-- The details of `app.selected`. Only the way back until they are built. -->
<script lang="ts">
  import { resolve } from '$app/paths'
  import { app } from '#lib/data/store.svelte.ts'
  import { fmtDate, m } from '#lib/i18n/index.svelte.ts'
</script>

<svelte:head><title>{fmtDate(app.selected, 'dayMonth')} · {m.common.appName}</title></svelte:head>

<a href={resolve('/')}>← {m.day.calendar}</a>
<h1>{fmtDate(app.selected, 'weekdayDayMonth')}</h1>

<style>
  a {
    display: inline-flex;
    align-items: center;
    min-height: 2.75rem;
    color: inherit;
    font-weight: 600;
    text-decoration: none;
  }
</style>
