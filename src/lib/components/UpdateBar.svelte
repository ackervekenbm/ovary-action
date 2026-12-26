<!-- Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
     SPDX-License-Identifier: AGPL-3.0-or-later -->

<!-- Offers a new version once all of it is on the phone, and reports to the worker that the app started. Always
     mounted, so that every open tab reloads when she updates in one; `shown` says whether the offer may be on
     screen, which it may not during first start. There an opening takes the new version by itself, so that a
     phone stuck in first start still gets the fix. -->
<script lang="ts">
  import { onMount, tick } from 'svelte'
  import { version } from '$app/env'
  import { routes } from '$app/manifest'
  import { preloadCode } from '$app/navigation'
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
  let problem = $state<'save' | 'copy' | 'update'>()
  let worker: ServiceWorker | null | undefined

  // Not there without HTTPS.
  const sw = navigator.serviceWorker

  const ask = <T,>(to: ServiceWorker, question: 'version' | 'use') =>
    new Promise<T>((answer) => {
      const { port1, port2 } = new MessageChannel()
      port1.onmessage = (event) => answer(event.data as T)
      to.postMessage(question, [port2])
    })

  async function look() {
    const registration = await sw?.getRegistration()
    // A waiting one is newest. An active one can be newer too: the app was closed since it arrived.
    worker = registration?.waiting ?? registration?.active
    if (!worker) return
    const found = await ask<string | undefined>(worker, 'version')
    offered = found === version ? undefined : found
  }

  // Everything typed is stored before anything reloads.
  async function store(): Promise<boolean> {
    await app.settled()
    const ok = await flushText()
    await app.settled()
    return ok
  }

  async function update(anyway = false) {
    busy = true
    problem = undefined
    const fail = (what: typeof problem) => {
      problem = what
      busy = false
    }
    if (!(await store())) return fail('save')
    // Data this version cannot open is not touched by it, and there is nothing to copy it with.
    if (!anyway && !app.loadError) {
      try {
        await copyBeforeUpdate()
      } catch {
        return fail('copy')
      }
    }
    // On success the worker reloads every tab.
    if (!(await ask<boolean>(worker!, 'use'))) fail('update')
  }

  // Sent by the worker, in every tab, when the version was changed by `update`.
  async function reload() {
    if (!(await store())) return void (problem = 'save')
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

  // Mounted means the first screen, or the app's own "can't open your entries", is up.
  async function started() {
    if (document.readyState !== 'complete') await new Promise((done) => addEventListener('load', done, { once: true }))
    await tick()
    clearTimeout(window.stuckTimer)
    if (!sw) return
    const registration = await sw.ready
    registration.active!.postMessage('started')
    // Loaded while the worker was taking over, this page has no worker: fetch the other screens while it can.
    if (!sw.controller)
      for (const route of routes) if (route.page) void preloadCode(route.id).catch(() => {})
  }

  onMount(() => {
    void started()
    if (!sw) return
    const message = (event: MessageEvent) => void (event.data === 'reload' && reload())
    sw.addEventListener('message', message)
    sw.startMessages()
    const watch = (installing: ServiceWorker | null) => installing?.addEventListener('statechange', () => void look())
    void sw.ready.then(async (registration) => {
      registration.addEventListener('updatefound', () => watch(registration.installing))
      watch(registration.installing)
      await look()
      // Only on opening, never under her hands.
      if (!shown && offered) void update()
    })
    return () => sw.removeEventListener('message', message)
  })
</script>

<svelte:document onvisibilitychange={check} />

<!-- In the flow of the page, so it covers nothing. -->
<div role="status">
  {#if (shown || problem === 'copy') && offered && offered !== later}
    <div class="card">
      <p>{problem === 'copy' ? m.update.noCopy : m.update.ready}</p>
      {#if problem === 'update'}<p class="wrong">{m.update.failed}</p>{/if}
      <div class="buttons">
        <button type="button" class="pill" disabled={busy} onclick={() => update(problem === 'copy')}>
          {problem === 'copy' ? m.update.anyway : m.update.now}
        </button>
        <button type="button" class="ghost" onclick={() => (later = offered)}>{m.update.later}</button>
      </div>
    </div>
  {/if}
</div>
{#if problem === 'save'}<SaveError />{/if}

<style>
  .card {
    margin-bottom: 1rem;
  }
  p {
    margin: 0 0 0.5rem;
    font-weight: 600;
  }
</style>
