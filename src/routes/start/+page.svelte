<!-- Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
     SPDX-License-Identifier: AGPL-3.0-or-later -->

<!-- First start: language, the home screen, new or restore, a theme, past periods, the recovery code. -->
<script lang="ts">
  import { goto } from '$app/navigation'
  import { asset, resolve } from '$app/paths'
  import { backupNow, setUpBackup } from '#lib/backup/client.ts'
  import { backups } from '#lib/backup/status.svelte.ts'
  import Icon from '#lib/components/Icon.svelte'
  import Import from '#lib/components/Import.svelte'
  import PeriodEditor from '#lib/components/PeriodEditor.svelte'
  import RecoveryCode from '#lib/components/RecoveryCode.svelte'
  import Restore from '#lib/components/Restore.svelte'
  import SaveError from '#lib/components/SaveError.svelte'
  import StartHero from '#lib/components/StartHero.svelte'
  import ThemePicker from '#lib/components/ThemePicker.svelte'
  import { daysBetween } from '#lib/cycle/dates.ts'
  import type { Period } from '#lib/cycle/types.ts'
  import { app } from '#lib/data/store.svelte.ts'
  import { finished } from '#lib/finished.svelte.ts'
  import { fmtDate, fmtRange, language, m, phoneTexts } from '#lib/i18n/index.svelte.ts'
  import { gate } from '#lib/gate.svelte.ts'
  import { isSafari } from '#lib/start.ts'
  import { themeFor } from '#lib/themes/index.ts'

  let restoring = $state(false)
  // How many periods there were when the import was opened.
  let importing = $state<number>()
  let failed = $state(false)
  let busy = $state(false)
  let trouble = $state<'' | 'unreachable' | 'conflict' | 'failed'>('')
  let codeFailed = $state(false)
  let editor = $state<PeriodEditor>()
  let copied = $state<boolean>()
  let notice = $state('')

  const safari = isSafari(navigator.userAgent)
  const address = `${location.origin}${resolve('/')}`
  async function copyAddress() {
    copied = await (navigator.clipboard?.writeText(address).then(
      () => true,
      () => false,
    ) ?? Promise.resolve(false))
  }

  const step = $derived(gate.step)
  const menu = $derived(phoneTexts().start)
  $effect(() => {
    if (gate.step === null) void goto(resolve('/'), { replace: true })
  })
  // The previous step has gone, with the button just used.
  const focus = (node: HTMLElement) => node.focus()

  const periods = $derived(app.doc.periods.toSorted((a, b) => b.start.localeCompare(a.start)))
  const dates = (p: Period) => (p.end ? fmtRange(p.start, p.end, 'full') : fmtDate(p.start, 'full'))
  const theme = $derived(app.doc.settings.theme)
  const themeName = $derived(themeFor(theme, app.today).name[language()])

  async function choose(code: 'en' | 'pl') {
    notice = ''
    failed = !(await app.save((d) => void (d.settings.language = code)))
    if (!failed) gate.go(gate.blocked ? 'home' : 'how')
  }

  async function makeCode() {
    codeFailed = false
    try {
      await setUpBackup()
      await backups.refresh()
    } catch {
      codeFailed = true
    }
    await finished()
  }
  $effect(() => {
    if (step === 'code') void makeCode()
  })

  // A restored phone has its code already; the first backup need not hold up the start. A file sealed with another
  // code leaves the phone's own one, which still has to be typed.
  async function restored(problem = '') {
    await backups.refresh()
    // Also when the code could not be stored: the start only ends with a stored code that was typed back.
    if (!backups.status?.confirmed) {
      notice = problem
      return gate.go('code')
    }
    void backupNow().then(() => backups.refresh())
    void gate.finish()
  }

  // The first backup. If it does not work, the app says why, once, and goes on with the next tap.
  async function finish() {
    if (busy) return
    busy = true
    const result = await backupNow()
    await backups.refresh()
    busy = false
    if (result !== 'done' && result !== 'notNeeded' && !trouble) {
      trouble = result
      await finished()
    } else await gate.finish()
  }
</script>

<svelte:head><title>{m.common.appName}</title></svelte:head>

{#snippet bar(back: () => void, n = 0)}
  <div class="bar">
    <button type="button" class="back" onclick={back}><Icon name="previous" size={20} />{m.common.back}</button>
    {#if n}
      <div class="steps" role="img" aria-label={m.start.step(n)}>
        {#each [1, 2, 3] as i (i)}<i class={{ on: i <= n }}></i>{/each}
      </div>
    {/if}
  </div>
{/snippet}

<div class="start">
  <!-- Plain http: said before anything is entered. -->
  {#if !isSecureContext}<p class="insecure" role="alert">{m.errors.insecure}</p>{/if}

  {#if step === 'language'}
    <div class="middle">
      <StartHero>
        <h1 class="name" tabindex="-1" {@attach focus}>{m.common.appName}</h1>
        <small>{m.start.welcome}</small>
      </StartHero>
    </div>
    <div class="foot">
      <h2>{m.start.chooseLanguage}</h2>
      <!-- The language on screen, which is the phone's at first, stands out. -->
      <button type="button" class={language() === 'en' ? 'pill' : 'ghost'} lang="en" onclick={() => choose('en')}>English</button>
      <button type="button" class={language() === 'pl' ? 'pill' : 'ghost'} lang="pl" onclick={() => choose('pl')}>Polski</button>
      {#if failed}<SaveError />{/if}
    </div>
  {:else if step === 'home'}
    {@render bar(() => gate.go('language'))}
    <StartHero icon="phone" />
    {#if safari}
      <h1 tabindex="-1" {@attach focus}>{m.start.homeTitle}</h1>
      <p class="lead">{m.start.homeWhy}</p>
      <ol class="cards">
        <li>
          <b class="number">1</b>
          <span><b>{m.start.homeShare(menu.menuShare)}</b> <span class="hint">{m.start.homeShareHint}</span></span>
          <Icon name="share" size={32} />
        </li>
        <li>
          <b class="number">2</b>
          <b>{m.start.homeAdd(menu.menuRow)}</b>
          <Icon name="add" size={32} />
        </li>
        <li>
          <b class="number">3</b>
          <span><b>{m.start.homeOpen}</b> <span class="hint">{m.start.homeOpenHint}</span></span>
          <img src={asset('apple-touch-icon.png')} width="44" height="44" alt="" />
        </li>
      </ol>
    {:else}
      <h1 tabindex="-1" {@attach focus}>{m.start.safariTitle}</h1>
      <p class="lead">{m.start.safariWhy}</p>
      <div class="box address">{address}</div>
      <p class="said" role="status">{copied === undefined ? '' : copied ? m.recovery.copied : m.start.selectAddress}</p>
      <div class="foot">
        <button type="button" class="pill" onclick={copyAddress}>{m.start.copyAddress}</button>
      </div>
    {/if}
  {:else if step === 'how' && restoring}
    {@render bar(() => (restoring = false))}
    <StartHero icon="restore" />
    <h1 tabindex="-1" {@attach focus}>{m.start.restoreTitle}</h1>
    <p class="lead">{m.start.restoreLead}</p>
    <Restore onrestored={restored} />
  {:else if step === 'how'}
    {@render bar(() => gate.go('language'))}
    <div class="middle">
      <StartHero><h1 tabindex="-1" {@attach focus}>{m.start.howTitle}</h1></StartHero>
    </div>
    <div class="foot">
      <button type="button" class="choice main" aria-labelledby="fresh" aria-describedby="fresh-hint" onclick={() => gate.go('theme')}>
        <span class="blob"><Icon name="calendar" /></span>
        <span><b id="fresh">{m.start.fresh}</b><span class="hint" id="fresh-hint">{m.start.freshHint}</span></span>
        <Icon name="next" size={20} />
      </button>
      <button type="button" class="choice" aria-labelledby="restore" aria-describedby="restore-hint" onclick={() => (restoring = true)}>
        <span class="blob"><Icon name="restore" /></span>
        <span><b id="restore">{m.start.restore}</b><span class="hint" id="restore-hint">{m.start.restoreHint}</span></span>
        <Icon name="next" size={20} />
      </button>
    </div>
  {:else if step === 'theme'}
    {@render bar(() => gate.go('how'), 1)}
    <StartHero pick>
      <strong>{themeName}</strong>
      {#if theme === 'seasons'}<small>{m.start.withSeasons}</small>{/if}
    </StartHero>
    <h1 class="under" tabindex="-1" {@attach focus}>{m.start.themeTitle}</h1>
    <p class="lead">{m.start.themeLead}</p>
    <ThemePicker />
    <div class="foot stick">
      <button type="button" class="pill" onclick={() => gate.go('past')}>{m.common.next}</button>
    </div>
  {:else if step === 'past' && importing !== undefined}
    {@render bar(() => (importing = undefined), 2)}
    <h1 tabindex="-1" {@attach focus}>{m.import.title}</h1>
    <Import />
    {#if periods.length > importing}
      <div class="foot">
        <button type="button" class="pill" onclick={() => (importing = undefined)}>{m.common.done}</button>
      </div>
    {/if}
  {:else if step === 'past'}
    {@render bar(() => gate.go('theme'), 2)}
    <StartHero icon="calendar" />
    <h1 tabindex="-1" {@attach focus}>{m.start.pastTitle}</h1>
    <p class="lead">{periods.length && periods.length < 4 ? m.start.pastEnough : m.start.pastLead}</p>
    <p class="sr" role="status">{periods.length ? m.start.added(periods.length) : ''}</p>
    {#if periods.length}
      <ul class="periods">
        {#each periods as p (p.start)}
          <li>
            <i aria-hidden="true"></i>
            <span>
              {dates(p)}
              <span class="hint">{p.end ? m.common.days(daysBetween(p.start, p.end) + 1) : m.periodEditor.noEnd}</span>
            </span>
            <button type="button" class="quiet" onclick={(e) => editor!.show(p.start, e.currentTarget)}>
              {m.common.edit}<span class="sr">: {dates(p)}</span>
            </button>
          </li>
        {/each}
      </ul>
      <div class="buttons more">
        <button type="button" class="ghost" onclick={(e) => editor!.show('new', e.currentTarget)}>{m.start.another}</button>
        <button type="button" class="quiet" onclick={() => (importing = periods.length)}>{m.start.importFile}</button>
      </div>
      <div class="foot stick">
        <button type="button" class="pill" onclick={() => gate.go('code')}>{m.common.next}</button>
      </div>
    {:else}
      <ul class="cards">
        <li>
          <b class="number" aria-hidden="true">2</b>
          <span><b>{m.start.two}</b> <span class="hint">{m.start.twoHint}</span></span>
        </li>
        <li>
          <b class="number" aria-hidden="true">4</b>
          <span><b>{m.start.four}</b> <span class="hint">{m.start.fourHint}</span></span>
        </li>
      </ul>
      <div class="foot">
        <button type="button" class="pill" onclick={(e) => editor!.show('new', e.currentTarget)}>{m.periodEditor.add}</button>
        <button type="button" class="ghost" onclick={() => (importing = 0)}>{m.start.importFile}</button>
        <button type="button" class="quiet" onclick={() => gate.go('code')}>{m.common.skip}</button>
      </div>
    {/if}
  {:else if step === 'code' && backups.status?.confirmed}
    <!-- Only once the code is typed back, so the user is known to have it. -->
    <StartHero><h1 tabindex="-1" {@attach focus}>{m.start.doneTitle}</h1></StartHero>
    <ul class="done">
      <li><Icon name="check" />{m.start.doneTheme(theme === 'seasons' ? m.settings.followSeasons : themeName)}</li>
      {#if periods.length}<li><Icon name="check" />{m.start.added(periods.length)}</li>{/if}
      <li><Icon name="check" />{m.start.doneCode}</li>
    </ul>
    <p class={{ box: trouble }} role="status">
      {trouble === 'unreachable' ? m.recovery.offline : trouble ? m.backup.result[trouble] : ''}
    </p>
    <div class="foot">
      <button type="button" class="pill" disabled={busy} onclick={finish}>{busy ? m.backup.working : m.start.finish}</button>
    </div>
  {:else if step === 'code'}
    {@render bar(() => gate.go('past'), 3)}
    <StartHero icon="key" />
    <h1 tabindex="-1" {@attach focus}>{m.recovery.title}</h1>
    {#if notice}<p class="wrong" role="alert">{notice}</p>{/if}
    <RecoveryCode />
    {#if codeFailed}
      <p class="wrong" role="alert">{m.recovery.checkFailed}</p>
      <button type="button" class="ghost" onclick={makeCode}>{m.errors.retry}</button>
    {/if}
  {/if}
</div>
{#if step === 'past'}<PeriodEditor bind:this={editor} />{/if}

<style>
  .insecure {
    margin: 0 0 1rem;
    padding: 0.75rem 1rem;
    border: 1.5px solid var(--danger);
    border-radius: 1rem;
    color: var(--danger);
    font-weight: 600;
  }
  .bar {
    position: relative;
    /* Above the drawing, which reaches under it. */
    z-index: 1;
    display: grid;
    grid-template-columns: 1fr auto 1fr;
    align-items: center;
    margin-top: -0.5rem;
  }
  .back {
    gap: 0.15rem;
    justify-self: start;
    min-width: max-content;
    margin-left: -0.4rem;
    padding-right: 0.5rem;
  }
  .steps {
    display: flex;
    gap: 6px;
  }
  .steps i {
    width: 28px;
    height: 5px;
    border-radius: 1rem;
    background: var(--line);
  }
  .steps .on {
    background: var(--accent);
  }
  .middle {
    margin-block: auto;
  }
  .under {
    margin-top: 0.75rem;
  }
  h2 {
    margin-bottom: 0.5rem;
    color: var(--muted);
    font: inherit;
    font-size: 1rem;
    letter-spacing: 0;
    text-align: center;
  }
  /* Stays in reach below a list that scrolls. */
  .stick {
    position: sticky;
    bottom: 0;
    margin: auto -1.25rem -2.25rem;
    padding: 1rem 1.25rem 2.25rem;
    background: linear-gradient(transparent, var(--bg) 1rem);
  }
  /* A phone on its side has no room to spare for it. */
  @media (max-height: 500px) {
    .stick {
      position: static;
    }
  }
  .choice {
    display: grid;
    grid-template-columns: 44px minmax(0, 1fr) auto;
    align-items: center;
    gap: 0.75rem;
    width: 100%;
    padding: 0.875rem;
    border: 1.5px solid var(--line);
    border-radius: 1.25rem;
    background: var(--surface);
    text-align: left;
  }
  .choice.main {
    border: 2px solid var(--accent);
  }
  .choice b {
    display: block;
    /* Larger text must not break a word in two. */
    font-size: min(1.0625rem, 6.5vw);
    font-weight: 650;
    line-height: 1.25;
  }
  .choice .hint {
    font-size: min(0.875rem, 5.5vw);
  }
  .choice > :global(svg) {
    color: var(--muted);
  }
  .blob {
    display: grid;
    place-items: center;
    width: 44px;
    height: 44px;
    border-radius: 50%;
    background: var(--soft);
    color: var(--accent);
  }
  /* Larger text gets the icon's room, so that no word breaks in two. */
  .foot {
    container-type: inline-size;
  }
  @container (max-width: 14rem) {
    .blob {
      display: none;
    }
    .choice {
      grid-template-columns: minmax(0, 1fr) auto;
    }
  }
  .hint {
    display: block;
    margin-top: 0.125rem;
    font-size: 0.875rem;
    line-height: 1.3;
    text-wrap: pretty;
  }
  ol,
  ul {
    margin: 1.25rem 0 0;
    padding: 0;
    list-style: none;
  }
  .cards {
    display: grid;
    gap: 0.625rem;
  }
  .cards li {
    display: grid;
    grid-template-columns: 1.75rem minmax(0, 1fr) auto;
    align-items: center;
    gap: 0.75rem;
    min-height: 4.25rem;
    padding: 0.75rem 1rem;
    border-radius: 1rem;
    background: var(--soft);
  }
  .cards b {
    font-weight: 650;
  }
  .cards > li > :global(svg) {
    color: var(--accent);
  }
  .number {
    display: grid;
    place-items: center;
    height: 1.75rem;
    border-radius: 50%;
    background: var(--accent);
    color: var(--onAccent);
  }
  img {
    border-radius: 0.625rem;
  }
  .address {
    font-weight: 600;
    overflow-wrap: anywhere;
    user-select: all;
  }
  .said {
    text-align: center;
  }
  .periods li {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.75rem;
    min-height: 3.5rem;
    border-bottom: 1px solid var(--line);
    font-weight: 600;
  }
  .periods li > span {
    flex: 1 1 7rem;
    min-width: 0;
  }
  .periods i {
    width: 0.75rem;
    height: 0.75rem;
    border: 2px solid var(--periodLine);
    border-radius: 50%;
    background: var(--period);
  }
  .more {
    justify-content: center;
    margin-top: 1rem;
  }
  .done {
    width: fit-content;
    margin-inline: auto;
  }
  .done li {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    min-height: 2.75rem;
    font-size: 1rem;
  }
  .done :global(svg) {
    color: var(--accent);
  }
  p:empty {
    display: none;
  }
  @media (prefers-reduced-motion: no-preference) {
    .start > :global(*) {
      animation: in 0.25s ease-out;
    }
    @keyframes -global-in {
      from {
        opacity: 0;
        transform: translateY(0.375rem);
      }
    }
  }
</style>
