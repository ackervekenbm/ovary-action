<!-- Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
     SPDX-License-Identifier: AGPL-3.0-or-later -->

<!-- Chooses a file. The browser's own button speaks the phone's language, so this one replaces it. -->
<script lang="ts">
  let { label, onpick, quiet = false }: { label: string; onpick: (file: File) => void; quiet?: boolean } = $props()

  let input: HTMLInputElement
  let name = $state('')

  function choose() {
    // Emptied before choosing, so the same file can be chosen again.
    input.value = ''
    input.click()
  }
  function picked() {
    const file = input.files?.[0]
    if (!file) return
    name = file.name
    onpick(file)
  }
</script>

<div class={['buttons', { centre: quiet }]}>
  <button type="button" class={quiet ? 'quiet' : 'ghost'} onclick={choose}>{label}</button>
  <input hidden type="file" bind:this={input} onchange={picked} />
  {#if name}<span>{name}</span>{/if}
</div>

<style>
  div {
    align-items: center;
  }
  .centre {
    width: 100%;
    justify-content: center;
  }
  span {
    min-width: 0;
    overflow-wrap: anywhere;
  }
</style>
