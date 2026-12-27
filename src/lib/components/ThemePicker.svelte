<!-- Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
     SPDX-License-Identifier: AGPL-3.0-or-later -->

<!-- Every theme as a small picture of itself, in its own colours. Choosing one shows and stores it at once. -->
<script lang="ts">
  import { MediaQuery } from 'svelte/reactivity'
  import { app } from '#lib/data/store.svelte.ts'
  import { language, m } from '#lib/i18n/index.svelte.ts'
  import { themeFor, themes, type Theme } from '#lib/themes/index.ts'
  import Icon from './Icon.svelte'
  import SaveError from './SaveError.svelte'

  let group: HTMLFieldSetElement
  let failed = $state(false)

  const dark = new MediaQuery('prefers-color-scheme: dark')
  const palette = (theme: Theme) => (dark.current ? theme.dark : theme.light)
  const colours = (theme: Theme) =>
    Object.entries(palette(theme))
      .map(([name, value]) => `--${name}:${value}`)
      .join(';')

  const setting = $derived(app.doc.settings.theme)
  const chosen = $derived(setting === 'seasons' ? setting : themeFor(setting, app.today).id)

  async function choose(id: string) {
    failed = !(await app.save((d) => void (d.settings.theme = id)))
    // The browser has moved the mark already.
    if (failed) for (const radio of group.querySelectorAll('input')) radio.checked = radio.value === chosen
  }
</script>

<!-- Above the tiles: below them it would be behind the button at the bottom. -->
{#if failed}<SaveError />{/if}
<fieldset bind:this={group} aria-label={m.start.themeTitle}>
  {#each themes as theme (theme.id)}
    <label class="tile">
      <input type="radio" name="theme" value={theme.id} checked={chosen === theme.id} onchange={() => choose(theme.id)} />
      <span class="picture" style={colours(theme)}>
        <span class="art"><theme.Art /></span>
        <span class="ring"><Icon name="check" size={22} /></span>
      </span>
      <span class="name">{theme.name[language()]}</span>
    </label>
  {/each}
  <label class="seasons">
    <input type="radio" name="theme" value="seasons" checked={chosen === 'seasons'} onchange={() => choose('seasons')} />
    <span class="dots" aria-hidden="true">
      {#each themes.filter((t) => t.season) as theme (theme.id)}
        <!-- Spring and autumn have pale rings, summer and winter strong ones. -->
        <i style:background={palette(theme)[theme.season === 'summer' || theme.season === 'winter' ? 'ring' : 'accent']}></i>
      {/each}
    </span>
    <span class="words">
      {m.settings.followSeasons}
      <span class="hint">{m.start.seasonNow(themeFor('seasons', app.today).name[language()])}</span>
    </span>
    <Icon name="check" />
  </label>
</fieldset>

<style>
  fieldset {
    /* The page's ink: inside a picture, --ink is that theme's own. */
    --mark: var(--ink);
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(max(4.5rem, 30%), 1fr));
    gap: 0.75rem 0.625rem;
    min-width: 0;
    margin: 1rem 0 0;
    padding: 0;
    border: 0;
  }
  label {
    position: relative;
    font-weight: 600;
    line-height: 1.25;
    cursor: pointer;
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
  /* The clicks are the input's. */
  label > span {
    pointer-events: none;
  }
  .picture {
    position: relative;
    display: grid;
    place-items: center;
    overflow: hidden;
    aspect-ratio: 3 / 2;
    border: 1.5px solid var(--line);
    border-radius: 1rem;
    background: var(--bg);
  }
  .art {
    position: absolute;
    inset: 0;
  }
  .ring {
    position: relative;
    display: grid;
    place-items: center;
    width: 44%;
    aspect-ratio: 1;
    border: 4px solid var(--ring);
    border-radius: 50%;
    background: var(--bg);
    color: var(--ink);
  }
  .name {
    display: block;
    margin-top: 0.5rem;
    font-size: 0.875rem;
    text-align: center;
  }
  .seasons {
    grid-column: 1 / -1;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.25rem 0.75rem;
    min-height: 3.25rem;
    padding: 0.5rem 1rem;
    border: 1.5px solid var(--line);
    border-radius: 1rem;
    background: var(--surface);
  }
  .words {
    flex: 1 1 6rem;
    min-width: 0;
  }
  .hint {
    display: block;
  }
  .dots {
    display: flex;
    flex: none;
  }
  i {
    width: 24px;
    height: 24px;
    border: 2px solid var(--surface);
    border-radius: 50%;
  }
  i + i {
    margin-left: -8px;
  }
  label :global(svg[width='22']),
  .seasons > :global(svg) {
    visibility: hidden;
  }
  input:checked ~ .picture .ring :global(svg),
  .seasons input:checked ~ :global(svg) {
    visibility: visible;
  }
  input:checked + .picture,
  .seasons:has(:checked) {
    border-color: transparent;
    outline: 3px solid var(--mark);
    outline-offset: 2px;
  }
  /* A second ring, so that the focus shows on the chosen one too. */
  input:focus-visible + .picture,
  .seasons:has(:focus-visible) {
    outline: 3px solid var(--mark);
    outline-offset: 5px;
    box-shadow: 0 0 0 3px var(--mark);
  }
</style>
