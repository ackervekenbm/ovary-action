<!-- Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
     SPDX-License-Identifier: AGPL-3.0-or-later -->

<script lang="ts">
  import { MediaQuery } from 'svelte/reactivity'
  import { page } from '$app/state'
  import Nav from '#lib/components/Nav.svelte'
  import { NewerDataError } from '#lib/data/migrate.ts'
  import { app } from '#lib/data/store.svelte.ts'
  import { detectLanguage, m, setLanguage } from '#lib/i18n/index.svelte.ts'
  import { themeFor } from '#lib/themes/index.ts'
  import type { LayoutProps } from './$types'
  import '../app.css'

  let { children }: LayoutProps = $props()

  const dark = new MediaQuery('prefers-color-scheme: dark')
  const theme = $derived(themeFor(app.doc.settings.theme, app.today))
  // Opened from a day, with their own way back.
  const withoutNav = $derived(['/log', '/day'].includes(page.route.id ?? ''))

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

<div class="frame">
  {#if app.loadError}
    <main>
      <p role="alert">{app.loadError instanceof NewerDataError ? m.errors.newerData : m.errors.loadFailed}</p>
    </main>
  {:else if app.ready}
    <main>
      {@render children()}
    </main>
    {#if !withoutNav}<Nav />{/if}
  {/if}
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
