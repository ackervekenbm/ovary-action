<!-- Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
     SPDX-License-Identifier: AGPL-3.0-or-later -->

<!-- Logs `app.selected`. The day is not in the address, so it never reaches the server or the history. -->
<script lang="ts">
  import { resolve } from '$app/paths'
  import { app } from '#lib/data/store.svelte.ts'
  import { fmtDate, m } from '#lib/i18n/index.svelte.ts'
</script>

<svelte:head><title>{m.nav.log} · {m.common.appName}</title></svelte:head>

<header>
  <h1>{fmtDate(app.selected, 'dayMonth')}</h1>
  <a href={resolve('/')}>{m.common.done}</a>
</header>

<style>
  header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
  }
  h1 {
    font-size: 1.625rem;
  }
  a {
    display: grid;
    min-width: 2.75rem;
    min-height: 2.75rem;
    place-items: center end;
    color: inherit;
    font-weight: 600;
    text-decoration: none;
  }
</style>
