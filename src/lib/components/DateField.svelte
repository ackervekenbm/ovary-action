<!-- Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
     SPDX-License-Identifier: AGPL-3.0-or-later -->

<!-- A date. An iPhone writes it in the phone's language, so there the app draws its own words over it. The calendar
     that opens stays the phone's. -->
<script lang="ts">
  import type { HTMLInputAttributes } from 'svelte/elements'
  import { fmtDate } from '#lib/i18n/index.svelte.ts'

  let {
    value = $bindable(''),
    element = $bindable(),
    ...rest
  }: Omit<HTMLInputAttributes, 'type' | 'value'> & { value?: string; element?: HTMLInputElement } = $props()
</script>

<span data-shown={value ? fmtDate(value, 'shortYear') : ''}>
  <input class="field" type="date" bind:value bind:this={element} {...rest} />
</span>

<style>
  span {
    display: grid;
    min-width: 0;
    max-width: 100%;
  }
  /* Only an iPhone or iPad knows this property. */
  @supports (-webkit-touch-callout: none) {
    input {
      grid-area: 1 / 1;
      color: transparent;
    }
    span::after {
      grid-area: 1 / 1;
      place-self: center start;
      padding: 0 0.75rem;
      font-size: min(max(1rem, 16px), 5.5vw);
      font-weight: 400;
      white-space: nowrap;
      pointer-events: none;
      content: attr(data-shown);
      /* Not read out twice; before iOS 17.4 this line is not understood. */
      content: attr(data-shown) / '';
    }
  }
</style>
