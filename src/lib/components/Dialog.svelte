<!-- Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
     SPDX-License-Identifier: AGPL-3.0-or-later -->

<!-- A sheet from the bottom of the screen. Keep it mounted and change `open`: the browser gives the focus
     back to where it was only when the dialog closes, not when it is removed. -->
<script lang="ts">
  import type { Snippet } from 'svelte'
  import { m } from '#lib/i18n/index.svelte.ts'
  import Icon from './Icon.svelte'

  let { open = $bindable(false), title, children }: { open?: boolean; title: string; children: Snippet } = $props()

  const id = $props.id()
  let dialog: HTMLDialogElement
  let heading: HTMLElement

  // For a caller that changes what the sheet shows: the control just used is gone.
  export const focusTitle = () => heading.focus()

  $effect(() => {
    if (open && !dialog.open) dialog.showModal()
    else if (!open) dialog.close()
  })
</script>

<!-- The close event comes late: by then the dialog may be open again, or its page gone. -->
<dialog bind:this={dialog} aria-labelledby={id} onclose={(e) => (open = e.currentTarget.open)}>
  <header>
    <h2 {id} bind:this={heading} tabindex="-1">{title}</h2>
    <button type="button" aria-label={m.common.close} onclick={() => dialog.close()}><Icon name="close" /></button>
  </header>
  {@render children()}
</dialog>

<style>
  dialog {
    width: 100%;
    max-width: 30rem;
    max-height: calc(100dvh - env(safe-area-inset-top) - 1.5rem);
    margin: auto auto 0;
    padding: 0.5rem 1.25rem max(1.25rem, env(safe-area-inset-bottom));
    overflow: auto;
    overscroll-behavior: contain;
    border: 0;
    border-radius: 1.5rem 1.5rem 0 0;
    background: var(--surface);
    color: var(--ink);
  }
  dialog::backdrop {
    background: rgb(0 0 0 / 0.45);
  }
  header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.75rem;
  }
  h2 {
    min-width: 0;
    font-size: 1.4rem;
  }
  button {
    display: grid;
    flex: none;
    place-items: center;
    margin-right: -0.6rem;
    color: var(--muted);
  }
  @media (prefers-reduced-motion: no-preference) {
    dialog[open] {
      animation: rise 0.22s ease-out;
    }
  }
  @keyframes rise {
    from {
      transform: translateY(2rem);
      opacity: 0;
    }
  }
</style>
