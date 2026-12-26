<!-- Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
     SPDX-License-Identifier: AGPL-3.0-or-later -->

<script lang="ts">
  import { MediaQuery } from 'svelte/reactivity'
  import { afterNavigate, goto } from '$app/navigation'
  import { resolve } from '$app/paths'
  import { page } from '$app/state'
  import { backups } from '#lib/backup/status.svelte.ts'
  import Nav from '#lib/components/Nav.svelte'
  import Restore from '#lib/components/Restore.svelte'
  import UpdateBar from '#lib/components/UpdateBar.svelte'
  import { NewerDataError } from '#lib/data/migrate.ts'
  import { app } from '#lib/data/store.svelte.ts'
  import { announced, finished, forget } from '#lib/finished.svelte.ts'
  import { gate } from '#lib/gate.svelte.ts'
  import { detectLanguage, m, setLanguage } from '#lib/i18n/index.svelte.ts'
  import { followTextSize } from '#lib/text-size.ts'
  import { themeFor } from '#lib/themes/index.ts'
  import { onWiped } from '#lib/wiped.ts'
  import type { LayoutProps } from './$types'
  import '../app.css'

  let { children }: LayoutProps = $props()

  const dark = new MediaQuery('prefers-color-scheme: dark')
  const theme = $derived(themeFor(app.doc.settings.theme, app.today))
  // Opened from a day, with their own way back.
  const withoutNav = $derived(['/log', '/day', '/start'].includes(page.route.id ?? ''))
  // Readable before first start is over.
  const free = $derived(['/start', '/about'].includes(page.route.id ?? ''))

  let asked = false
  $effect(() => {
    if (!app.ready || asked) return
    asked = true
    const { periods, days, pauses } = app.doc
    const hasData = periods.length > 0 || Object.keys(days).length > 0 || pauses.length > 0
    void gate.load(hasData)
    void backups.open()
  })
  $effect(() => {
    if (gate.step && !free) void goto(resolve('/start'), { replaceState: true })
  })
  // Before anything is on screen, so nothing jumps.
  followTextSize()
  // A phone keeps the app open for days, so coming back to it is opening it too.
  const reopened = () => {
    if (document.visibilityState !== 'visible') return
    followTextSize()
    if (app.ready) void backups.open()
  }
  afterNavigate(forget)
  // Another tab deleted everything: start over, holding nothing.
  onWiped(() => location.replace(resolve('/start')))

  // Before the page is drawn, so nothing shows in the wrong language or colours.
  $effect.pre(() => {
    const language = app.doc.settings.language ?? detectLanguage(navigator.languages)
    setLanguage(language)
    document.documentElement.lang = language
  })
  $effect.pre(() => {
    const palette = dark.current ? theme.dark : theme.light
    const { style } = document.documentElement
    for (const [name, value] of Object.entries(palette)) style.setProperty(`--${name}`, value)
    // An empty value removes it, which leaves the app's own font.
    style.setProperty('--themeFont', theme.font ?? '')
    for (const meta of document.querySelectorAll('meta[name="theme-color"]')) meta.setAttribute('content', palette.bg)
  })
</script>

<svelte:document onvisibilitychange={reopened} />

<div class="frame">
  {#if app.loadError}
    <main>
      <UpdateBar shown />
      <h1>{m.errors.cantOpen}</h1>
      <p role="alert">{app.loadError instanceof NewerDataError ? m.errors.newerData : m.errors.loadFailed}</p>
      <!-- Nothing is written until a restore succeeds, and that keeps the unreadable entries as `previous`. -->
      {#if !(app.loadError instanceof NewerDataError)}
        <p>{m.errors.restoreInstead}</p>
        <Restore />
      {/if}
    </main>
  {:else if app.ready && gate.step !== undefined && (!gate.step || free)}
    <main>
      {#if backups.removed}
        <div role="status" class="card removed">
          {m.delete.finished}
          <button type="button" class="ghost" onclick={() => ((backups.removed = false), void finished())}>{m.common.close}</button>
        </div>
      {/if}
      <UpdateBar shown={!gate.step} />
      {@render children()}
    </main>
    {#if !withoutNav}<Nav />{/if}
  {/if}
  <p class="sr" role="status" id="announced">{announced()}</p>
</div>

<style>
  .frame {
    display: flex;
    flex-direction: column;
    min-height: 100dvh;
  }
  main {
    flex: 1;
    width: 100%;
    max-width: 30rem;
    margin: 0 auto;
    /* The bottom leaves room for the round button. */
    padding: calc(env(safe-area-inset-top) + 1rem) max(1.25rem, env(safe-area-inset-right)) 2.25rem
      max(1.25rem, env(safe-area-inset-left));
  }
  .removed {
    margin-bottom: 1rem;
  }
  p {
    margin: 2rem 0;
    font-size: 1.05rem;
  }
  @media print {
    /* A flex column does not break across pages reliably. */
    .frame {
      display: block;
      min-height: 0;
    }
    main {
      max-width: none;
      padding: 0;
    }
  }
</style>
