<!-- Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
     SPDX-License-Identifier: AGPL-3.0-or-later -->

<!-- Offers a new version once all of it is on the phone. Always mounted, so that every open tab reloads when
     she updates in one of them; `shown` says whether the offer may be on screen. -->
<script lang="ts">
  import { onMount } from 'svelte'
  import { version } from '$app/env'
  import { resolve } from '$app/paths'
  import { page } from '$app/state'
  import { copyBeforeUpdate } from '#lib/data/db.ts'
  import { app } from '#lib/data/store.svelte.ts'
  import { m } from '#lib/i18n/index.svelte.ts'
  import { flushText } from '#lib/unsaved.ts'
  import SaveError from './SaveError.svelte'

  let { shown }: { shown: boolean } = $props()

  // A version other than this page's, ready to use.
  let offered = $state<string>()
  let later = $state<string>()
  let busy = $state(false)
  let failed = $state(false)
  let worker: ServiceWorker | null | undefined

  // Not there without HTTPS.
  const sw = navigator.serviceWorker

  const ask = (to: ServiceWorker) =>
    new Promise<string>((answer) => {
      const { port1, port2 } = new MessageChannel()
      port1.onmessage = (event) => answer(event.data as string)
      to.postMessage('version', [port2])
    })

  async function look() {
    const registration = await sw?.getRegistration()
    // A waiting one is newest. An active one can be newer too: the app was closed since it arrived.
    worker = registration?.waiting ?? registration?.active
    if (!worker) return
    const found = await ask(worker)
    offered = found === version ? undefined : found
    busy = false
  }

  // Everything typed is stored before anything reloads.
  async function store(): Promise<boolean> {
    await app.settled()
    const ok = await flushText()
    await app.settled()
    return ok
  }

  async function update() {
    busy = true
    failed = false
    try {
      if (!(await store())) throw new Error('not saved')
      // Data this version cannot open is not touched by it, and there is nothing to copy it with.
      if (!app.loadError) await copyBeforeUpdate()
      worker!.postMessage('use')
    } catch {
      failed = true
      busy = false
    }
  }

  // Sent by the worker, in every tab, after a tap on "Update" and never otherwise.
  async function reload() {
    if (!(await store())) return void (failed = true)
    // A reload forgets which day was selected, so a day's screens go back to the calendar.
    if (['/log', '/day'].includes(page.route.id ?? '')) location.replace(resolve('/'))
    else location.reload()
  }

  // Also when she comes back: a phone keeps the app open for days. Never awaited, so a server that does not
  // answer holds nothing up.
  async function check() {
    if (document.visibilityState !== 'visible') return
    void look()
    await (await sw?.getRegistration())?.update().catch(() => {})
  }

  onMount(() => {
    if (!sw) return
    const message = (event: MessageEvent) => void (event.data === 'reload' && reload())
    sw.addEventListener('message', message)
    sw.startMessages()
    const watch = (installing: ServiceWorker | null) => installing?.addEventListener('statechange', () => void look())
    void sw.ready.then((registration) => {
      sw.controller?.postMessage('clean')
      registration.addEventListener('updatefound', () => watch(registration.installing))
      watch(registration.installing)
      void look()
    })
    return () => sw.removeEventListener('message', message)
  })
</script>

<svelte:document onvisibilitychange={check} />

<!-- In the flow of the page, so it covers nothing. -->
<div role="status">
  {#if shown && offered && offered !== later}
    <div class="card">
      <p>{m.update.ready}</p>
      <div class="buttons">
        <button type="button" class="pill" disabled={busy} onclick={update}>{m.update.now}</button>
        <button type="button" class="ghost" onclick={() => (later = offered)}>{m.update.later}</button>
      </div>
    </div>
  {/if}
</div>
{#if failed}<SaveError />{/if}

<style>
  .card {
    margin-bottom: 1rem;
  }
  p {
    margin: 0 0 0.5rem;
    font-weight: 600;
  }
</style>
