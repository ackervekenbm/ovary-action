<!-- Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
     SPDX-License-Identifier: AGPL-3.0-or-later -->

<!-- The calendar's circle and drawing on first start: large with words in it, or a small band with an icon. `pick`
     is the large one that leaves room for the themes below it. -->
<script lang="ts">
  import type { Snippet } from 'svelte'
  import { app } from '#lib/data/store.svelte.ts'
  import { themeFor } from '#lib/themes/index.ts'
  import Icon, { type IconName } from './Icon.svelte'

  let { icon, pick = false, children }: { icon?: IconName; pick?: boolean; children?: Snippet } = $props()

  const { Art } = $derived(themeFor(app.doc.settings.theme, app.today))
</script>

<div class={['hero', { small: icon, pick }]} aria-hidden={icon || pick ? 'true' : undefined}>
  <div class="art"><Art /></div>
  <div class="disc">
    {#if icon}<Icon name={icon} size={38} />{/if}
    {@render children?.()}
  </div>
</div>

<style>
  .hero {
    position: relative;
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    place-items: center;
    margin: 0 -1.25rem;
    padding: 0.75rem 1rem;
  }
  .art {
    position: absolute;
    inset: 0;
    overflow: hidden;
    --sides: linear-gradient(#000, #000);
    mask: var(--sides);
  }
  /* Wider than the page: the drawing ends softly instead of at a line. */
  @media (min-width: 30rem) {
    .art {
      --sides: linear-gradient(90deg, transparent, #000 12%, #000 88%, transparent);
    }
  }
  /* A circle, which grows taller when larger text needs the room. */
  .disc {
    position: relative;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    width: min(13.5rem, 100%);
    aspect-ratio: 1;
    padding: 0.5rem;
    border: 12px solid var(--ring);
    border-radius: 6.75rem;
    background: var(--bg);
    text-align: center;
  }
  .disc :global(:is(strong, h1)) {
    max-width: 100%;
    font: 400 1.75rem/1.05 var(--display);
    letter-spacing: -0.03em;
    text-wrap: balance;
  }
  .disc :global(h1.name) {
    font-size: 2.125rem;
  }
  .disc :global(small) {
    max-width: 9.5rem;
    margin-top: 0.4rem;
    color: var(--muted);
    font-size: 0.875rem;
    line-height: 1.25;
    text-wrap: balance;
  }
  .small {
    height: 8.25rem;
    margin-bottom: 1rem;
    padding: 0;
  }
  .small .art {
    mask: linear-gradient(transparent, #000 28%, #000 78%, transparent), var(--sides);
    mask-composite: intersect;
  }
  .small .disc {
    width: 6rem;
    border-width: 7px;
    color: var(--accent);
  }
  @media (max-width: 359px) {
    .hero:not(.small, .pick) .disc {
      width: min(11.5rem, 100%);
    }
    .disc :global(h1.name) {
      font-size: 1.875rem;
    }
  }
  @media (max-height: 700px) {
    .pick .disc {
      width: min(8.5rem, 100%);
      padding: 0.5rem 0;
      border-width: 9px;
    }
    .pick .disc :global(strong) {
      font-size: 1.25rem;
    }
    .pick .disc :global(small) {
      margin-top: 0.15rem;
      font-size: 0.75rem;
    }
  }
  @media (max-height: 600px) {
    .small {
      height: 5.5rem;
      margin-bottom: 0.75rem;
    }
    .small .disc {
      width: 4.5rem;
      border-width: 6px;
    }
  }
  @media (prefers-reduced-motion: no-preference) {
    .art {
      animation: fade 0.3s ease-out;
    }
    @keyframes fade {
      from {
        opacity: 0;
      }
    }
  }
</style>
