<!-- Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
     SPDX-License-Identifier: AGPL-3.0-or-later -->

<script lang="ts">
  import { onDestroy } from 'svelte'
  import { resolve } from '$app/paths'
  import { deleteEverything } from '#lib/backup/client.ts'
  import SettingsPage from '#lib/components/SettingsPage.svelte'
  import { app } from '#lib/data/store.svelte.ts'
  import { language, m } from '#lib/i18n/index.svelte.ts'
  import { announceWipe } from '#lib/wiped.ts'

  let typed = $state('')
  let busy = $state(false)
  let failed = $state(false)
  // What to say afterwards, in the language used until then: the wipe takes the setting with it.
  let said = $state<string[]>()
  let heading = $state<HTMLElement>()
  let wipedHere = false

  const word = $derived(m.delete.word)
  const matches = $derived(typed.trim().toLocaleUpperCase(language()).normalize() === word)

  async function remove(event: SubmitEvent) {
    event.preventDefault()
    if (busy || !matches) return
    busy = true
    failed = false
    const texts = { ...m.delete }
    try {
      await app.settled()
      // The phone is wiped before the server is asked, so the other tabs hear of it at once.
      const result = await deleteEverything(() => {
        wipedHere = true
        announceWipe()
        // This tab does not hear its own wipe: forget the entries here too.
        void app.reload()
      })
      said = [texts.done, ...(result === 'pending' ? [texts.offline] : []), texts.serverCopies, texts.phoneCopies, texts.startAgain]
      queueMicrotask(() => heading?.focus())
    } catch {
      failed = true
    }
    busy = false
  }

  // A full reload: no entries stay in memory.
  const again = () => location.replace(resolve('/start'))
  onDestroy(() => {
    if (wipedHere) again()
  })
</script>

<SettingsPage title={m.delete.title}>
  {#if said}
    <div class="stack" role="status">
      <p bind:this={heading} tabindex="-1"><b>{said[0]}</b></p>
      {#each said.slice(1, -1) as line (line)}<p>{line}</p>{/each}
      <button type="button" class="pill" onclick={again}>{said.at(-1)}</button>
    </div>
  {:else}
    <p>{m.delete.explain}</p>
    <p class="hint">{m.delete.serverCopies}</p>
    <p class="hint">
      {m.delete.phoneCopies}
      <a href="https://support.apple.com/en-us/102651" rel="external noreferrer">{m.delete.encryption}</a>
    </p>
    <p class="hint">{m.delete.copies}</p>
    <form class="stack" onsubmit={remove}>
      <label>
        {m.delete.type(word)}
        <input class="field" bind:value={typed} autocomplete="off" autocapitalize="characters" spellcheck="false" />
      </label>
      {#if failed}<p class="wrong" role="alert">{m.delete.failed}</p>{/if}
      <button class="pill" disabled={busy || !matches}>{busy ? m.delete.working : m.delete.confirm}</button>
    </form>
  {/if}
</SettingsPage>
