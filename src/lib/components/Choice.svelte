<!-- Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
     SPDX-License-Identifier: AGPL-3.0-or-later -->

<!-- A real radio button or checkbox, drawn as a chip. Chosen shows as a tick as well as a colour.
     `onpick` hears every click, also on a radio that is already chosen, which is how it is cleared. -->
<script lang="ts">
  type Props = { type?: 'radio' | 'checkbox'; name?: string; label: string; checked: boolean; onpick: (checked: boolean) => void }
  let { type = 'checkbox', name, label, checked, onpick }: Props = $props()
</script>

<label>
  <input {type} {name} {checked} onclick={(e) => onpick(e.currentTarget.checked)} />
  <span>{#if checked}<b aria-hidden="true">✓&nbsp;</b>{/if}{label}</span>
</label>

<style>
  label {
    position: relative;
    display: flex;
    flex: 1 0 auto;
    max-width: 100%;
  }
  input {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    margin: 0;
    opacity: 0;
    cursor: pointer;
  }
  span {
    display: flex;
    flex: 1;
    align-items: center;
    justify-content: center;
    min-width: 2.75rem;
    min-height: 2.75rem;
    padding: 0.25rem 0.75rem;
    border: 1.5px solid var(--muted);
    border-radius: 1.5rem;
    font-weight: 600;
    line-height: 1.2;
    text-align: center;
    /* The clicks are the input's. */
    pointer-events: none;
  }
  input:checked + span {
    border-color: var(--ink);
    background: var(--ink);
    color: var(--bg);
  }
  input:focus-visible + span {
    outline: 3px solid var(--ink);
    outline-offset: 2px;
  }
</style>
