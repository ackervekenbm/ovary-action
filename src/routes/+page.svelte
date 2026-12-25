<!-- Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
     SPDX-License-Identifier: AGPL-3.0-or-later -->

<script lang="ts">
  import { app } from '#lib/data/store.svelte.ts'
  import { fmtDate, m } from '#lib/i18n/index.svelte.ts'
  import { themeFor } from '#lib/themes/index.ts'

  const { Art } = $derived(themeFor(app.doc.settings.theme, app.today))
</script>

<svelte:head><title>{m.nav.calendar} · {m.common.appName}</title></svelte:head>

<!-- The circle is empty until the calendar page is built. -->
<div class="hero">
  <div class="art"><Art /></div>
  <div class="circle"></div>
</div>
<h1>{fmtDate(app.today, 'month')}</h1>

<style>
  .hero {
    position: relative;
    display: grid;
    place-items: center;
    min-height: 240px;
    margin: 0 -1.25rem;
  }
  .art {
    position: absolute;
    inset: 0;
    overflow: hidden;
  }
  .circle {
    position: relative;
    width: 216px;
    height: 216px;
    border: 12px solid var(--ring);
    border-radius: 50%;
    background: var(--bg);
  }
  h1 {
    margin-top: 0.75rem;
    color: var(--accent);
    font-size: 1.44rem;
    font-weight: 500;
    text-align: center;
  }
</style>
