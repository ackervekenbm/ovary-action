<!-- Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
     SPDX-License-Identifier: AGPL-3.0-or-later -->

<script lang="ts">
  import { resolve } from '$app/paths'
  import { m } from '#lib/i18n/index.svelte.ts'
</script>

<svelte:head><title>{m.errors.notFound} · {m.common.appName}</title></svelte:head>

<h1>{m.errors.notFound}</h1>
<p><a class="back" href={resolve('/')}>← {m.nav.calendar}</a></p>
