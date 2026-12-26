<!-- Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
     SPDX-License-Identifier: AGPL-3.0-or-later -->

<!-- The frame of a page under Settings. A real page, so the phone's back gesture works. -->
<script lang="ts">
  import type { Snippet } from 'svelte'
  import { resolve } from '$app/paths'
  import { m } from '#lib/i18n/index.svelte.ts'

  let { title, children }: { title: string; children: Snippet } = $props()
</script>

<svelte:head><title>{title} · {m.common.appName}</title></svelte:head>

<a class="back" href={resolve('/settings')}>← {m.settings.title}</a>
<h1>{title}</h1>
{@render children()}
