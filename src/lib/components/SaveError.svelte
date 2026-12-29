<!-- Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
     SPDX-License-Identifier: AGPL-3.0-or-later -->

<!-- Shown after `app.save` returned false. -->
<script lang="ts">
  import { app } from '#lib/data/store.svelte.ts'
  import { m } from '#lib/i18n/index.svelte.ts'

  // `text`: for where nothing typed stays on the screen.
  let { text = m.errors.notSaved }: { text?: string } = $props()
</script>

<p role="alert">
  {text}
  {#if app.saveError?.name === 'QuotaExceededError'}{m.errors.storageFull}{/if}
</p>

<style>
  p {
    margin: 0.5rem 0;
    color: var(--danger);
    font-weight: 600;
  }
</style>
