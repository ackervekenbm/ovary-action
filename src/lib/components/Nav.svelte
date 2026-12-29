<!-- Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
     SPDX-License-Identifier: AGPL-3.0-or-later -->

<script lang="ts">
  import { resolve } from '$app/paths'
  import { page } from '$app/state'
  import { app } from '#lib/data/store.svelte.ts'
  import { m } from '#lib/i18n/index.svelte.ts'
  import Icon from './Icon.svelte'
</script>

{#snippet item(route: '/' | '/insights' | '/doctor' | '/settings', name: 'calendar' | 'insights' | 'doctor' | 'settings')}
  {const here = $derived(route === '/settings' ? /^\/(settings|about)/.test(page.route.id ?? '') : page.route.id === route)}
  <a href={resolve(route)} aria-current={here ? 'page' : undefined}>
    <Icon {name} />
    {m.nav[name]}
  </a>
{/snippet}

<nav aria-label={m.nav.label}>
  <div>
    {@render item('/', 'calendar')}
    {@render item('/insights', 'insights')}
    <!-- A day that has not happened yet can't be logged. -->
    <a
      class="log"
      href={resolve('/log')}
      aria-label={m.nav.log}
      onclick={() => {
        if (app.selected > app.today) app.selected = app.today
      }}><Icon name="plus" size={28} /></a>
    {@render item('/doctor', 'doctor')}
    {@render item('/settings', 'settings')}
  </div>
</nav>

<style>
  nav {
    position: sticky;
    z-index: 2;
    bottom: 0;
    padding: 0.25rem max(6px, env(safe-area-inset-right)) max(0.5rem, env(safe-area-inset-bottom))
      max(6px, env(safe-area-inset-left));
    border-top: 1px solid var(--line);
    background: var(--bg);
  }
  div {
    display: grid;
    grid-template-columns: 1fr 1fr 66px 1fr 1fr;
    max-width: 30rem;
    margin: 0 auto;
  }
  a {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 3px;
    min-width: 0;
    min-height: 56px;
    border-radius: 0.75rem;
    color: var(--muted);
    /* Grows with the phone's text size only as far as the longest Polish label fits its column. */
    font-size: min(0.78rem, 3.2vw);
    font-weight: 600;
    text-decoration: none;
    white-space: nowrap;
  }
  a:focus-visible {
    outline-offset: -3px;
  }
  a[aria-current] {
    color: var(--accent);
    font-weight: 750;
  }
  .log {
    /* Inside the bar, so it covers nothing of the page. */
    place-self: center;
    width: 52px;
    min-height: 52px;
    border-radius: 50%;
    background: var(--accent);
    color: var(--onAccent);
  }
  .log:focus-visible {
    outline-offset: 2px;
  }
</style>
