<!-- Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
     SPDX-License-Identifier: AGPL-3.0-or-later -->

<!-- The circle: the countdown, or on its other side the fertile days; the button for today; and what
     has to be said beside them. -->
<script lang="ts">
  import { fertileWindow } from '#lib/cycle/analyse.ts'
  import { daysBetween } from '#lib/cycle/dates.ts'
  import { endPeriod, startPeriod } from '#lib/data/periods.ts'
  import { app } from '#lib/data/store.svelte.ts'
  import { fmtDate, fmtRange, m } from '#lib/i18n/index.svelte.ts'
  import { focusCircle, once } from '#lib/press.ts'
  import { themeFor } from '#lib/themes/index.ts'
  import SaveError from './SaveError.svelte'

  let { onperiods }: { onperiods: (target: string, from: EventTarget | null) => void } = $props()

  const { Art } = $derived(themeFor(app.doc.settings.theme, app.today))
  const a = $derived(app.analysis)
  const now = $derived(a.state)

  let side = $state<'period' | 'fertile'>('period')
  const flips = $derived(app.doc.settings.showFertile && !['empty', 'paused', 'noPrediction'].includes(now.kind))
  const fertile = $derived(flips && side === 'fertile')

  type Face = { number?: number; words: string; small?: string[] }
  function periodFace(): Face {
    // From today on, as on the calendar: earlier days have passed without a period.
    const from = () => (a.next[0]!.from > app.today ? a.next[0]!.from : app.today)
    const expected = () => [
      m.calendar.expected(fmtRange(from(), a.next[0]!.to, 'short')),
      ...(a.basis === 'typed' ? [m.calendar.fromEstimate] : []),
    ]
    switch (now.kind) {
      case 'countdown':
        return { number: now.days, words: m.calendar.daysToPeriod(now.days), small: expected() }
      case 'anyDay':
        return { words: m.calendar.anyDay, small: expected() }
      case 'late':
        return {
          number: now.days,
          words: m.calendar.daysLate(now.days),
          small: [m.calendar.expectedBy(fmtDate(a.expectedBy!, 'short'))],
        }
      case 'period':
        return {
          words: m.calendar.periodDay(now.day),
          small: now.daysToNext === undefined ? [] : [m.calendar.nextIn(now.daysToNext)],
        }
      case 'noPrediction':
        return { words: m.calendar.noPredictionTitle }
      case 'paused':
        return { words: m.calendar.pausedTitle }
      case 'empty':
        return { words: m.calendar.emptyTitle }
    }
  }
  function fertileFace(): Face {
    const window = fertileWindow(a)
    const note = m.common.notContraception
    if (!window) return { words: m.calendar.fertileUnknown, small: [note] }
    if (window.from <= app.today)
      return { words: m.calendar.fertileNow, small: [m.calendar.fertileUntil(fmtDate(window.to, 'short')), note] }
    const days = daysBetween(app.today, window.from)
    return { number: days, words: m.calendar.daysToFertile(days), small: [note] }
  }
  // What has to be said under the circle, most important first. Only two show, so it never becomes a wall.
  const notes = $derived.by(() => {
    const { showSex, showFertile } = app.doc.settings
    const late = now.kind === 'late'
    return [
      now.kind === 'paused' && now.reason === 'pregnancy' && m.calendar.pregnancyBleeding,
      a.longPeriod && m.insights.heavy,
      a.longPeriod && !a.longExpected && m.insights.prolonged,
      a.doubtful && m.calendar.doubtfulStart,
      // Hidden sex must not decide what the line says.
      (late || a.longLate) && (showSex && a.sexThisCycle ? m.calendar.lateTest : m.calendar.lateTestAny),
      // Hormonal birth control can stop periods, so their absence alone is no reason to go.
      a.longLate && !a.hormonal && m.insights.unusual,
      a.unreliable && m.chance.why[showSex ? 'emergencyPill' : 'other'],
      late && m.calendar.lateUnknown,
      now.kind !== 'paused' && a.hormonal && a.cycles.length > 0 && showFertile && m.chance.why.hormonal,
      now.kind === 'noPrediction' && (a.waiting ? m.calendar.afterPauseHint : m.calendar.noPredictionHint),
      now.kind === 'paused' && m.pause.reasons[now.reason],
      now.kind === 'empty' && m.calendar.emptyHint,
    ]
      .filter((note) => typeof note === 'string')
      .slice(0, 2)
  })
  const face = $derived(fertile ? fertileFace() : periodFace())
  // The number and its words as one phrase, then what tapping does.
  const spoken = $derived(
    [
      [face.number, face.words].filter((x) => x !== undefined).join(' '),
      ...(face.small ?? []),
      ...(flips ? [fertile ? m.calendar.showPeriod : m.calendar.showFertile] : []),
    ]
      .map((part) => part.replace(/\.$/, ''))
      .join('. '),
  )

  // Within a finished period there is nothing left to log today.
  const action = $derived(a.periodToday === 'open' ? 'end' : a.periodToday ? null : 'start')

  let failed = $state(false)
  // Undo lasts until anything else in the document changes.
  let undo = $state.raw<{ periods: typeof app.doc.periods; after: string } | null>(null)
  $effect(() => {
    if (undo && JSON.stringify(app.doc) !== undo.after) undo = null
  })

  const press = (kind: 'start' | 'end', from: EventTarget | null) =>
    once(async () => {
      failed = false
      const periods = app.doc.periods
      const running = a.cycles.at(-1)?.start
      const today = app.today
      let behind = false
      const ok = await app.save((d) => {
        if (kind === 'start') return startPeriod(d, today)
        try {
          // Removed elsewhere: never end an earlier one instead.
          if (!d.periods.some((p) => p.start === running)) throw new Error('that period is gone')
          endPeriod(d, today)
        } catch (e) {
          behind = true
          throw e
        }
      })
      // Changed elsewhere: show how it stands, and the period if it is still there.
      if (behind) {
        await app.reload()
        if (app.doc.periods.some((p) => p.start === running)) onperiods(running!, from)
        else await focusCircle()
        return false
      }
      failed = !ok
      if (!ok || JSON.stringify(app.doc.periods) === JSON.stringify(periods)) return false
      undo = { periods, after: JSON.stringify(app.doc) }
      if (kind === 'end') await focusCircle()
      return true
    })

  const takeBack = () =>
    once(async () => {
      if (!undo) return false
      const { periods, after } = undo
      const ok = await app.save((d) => {
        if (JSON.stringify(d) !== after) throw new Error('changed since')
        d.periods = structuredClone(periods)
      })
      failed = !ok
      if (ok) {
        undo = null
        await focusCircle()
      }
      return ok
    }, true)
</script>

<div class="hero">
  <div class="art"><Art /></div>
  <div class="disc" id="circle" role="group" aria-labelledby="circle-text" tabindex="-1">
    <svelte:element
      this={flips ? 'button' : 'div'}
      class="face"
      type={flips ? 'button' : undefined}
      role={flips ? 'button' : undefined}
      onclick={flips ? () => (side = fertile ? 'period' : 'fertile') : undefined}
    >
      <span class="sr" id="circle-text">{spoken}</span>
      {#if face.number !== undefined}
        <strong aria-hidden="true">{face.number}</strong>
        <span aria-hidden="true">{face.words}</span>
      {:else}
        <strong class="words" aria-hidden="true">{face.words}</strong>
      {/if}
      {#each face.small ?? [] as line (line)}<small aria-hidden="true">{line}</small>{/each}
    </svelte:element>
    {#if action}
      <button type="button" class="pill" onclick={(e) => press(action, e.currentTarget)}>
        {action === 'start' ? m.calendar.logStart : m.calendar.logEnd}
      </button>
    {/if}
    {#if flips}
      <span class="dots" aria-hidden="true"><i class={{ on: !fertile }}></i><i class={{ on: fertile }}></i></span>
    {/if}
  </div>
</div>

<!-- Always there: a screen reader misses a status that arrives together with its text. -->
<div class={['undo', { shown: undo }]} role="status">
  {#if undo}
    {m.log.saved}
    <button type="button" class="ghost" onclick={takeBack}>{m.common.undo}</button>
  {/if}
</div>
<!-- A later save that works clears the store's error, and this with it. -->
{#if failed && app.saveError}<SaveError />{/if}
<div class="notes">
  {#each notes as note (note)}<p>{note}</p>{/each}
  {#if now.kind === 'empty'}
    <button type="button" class="ghost" onclick={(e) => onperiods('new', e.currentTarget)}>{m.periodEditor.add}</button>
  {/if}
</div>

<style>
  .hero {
    position: relative;
    display: grid;
    /* So that the circle's 100% is the page, however long its words are. */
    grid-template-columns: minmax(0, 1fr);
    justify-items: center;
    margin: -0.75rem -1.25rem 0;
    padding: 0.75rem 1rem;
  }
  .art {
    position: absolute;
    inset: 0;
    overflow: hidden;
  }
  /* Wider than the page: the drawing ends softly instead of at a line. */
  @media (min-width: 30rem) {
    .art {
      -webkit-mask: linear-gradient(90deg, transparent, #000 12%, #000 88%, transparent);
      mask: linear-gradient(90deg, transparent, #000 12%, #000 88%, transparent);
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
    min-width: 0;
    aspect-ratio: 1;
    padding: 0.5rem 0.25rem;
    border: 12px solid var(--ring);
    border-radius: 6.75rem;
    background: var(--bg);
    text-align: center;
  }
  .face {
    display: flex;
    flex-direction: column;
    align-items: center;
    max-width: 100%;
    padding: 0 0.4rem;
    border-radius: 1rem;
  }
  strong {
    font: 300 3.875rem/0.95 var(--display);
    letter-spacing: -0.03em;
  }
  strong.words {
    /* Narrow enough to break after "Period,". */
    max-width: min(10rem, 100%);
    font-size: 1.75rem;
    font-weight: 400;
    line-height: 1.05;
    text-wrap: balance;
  }
  .face > span:not(.sr) {
    font-size: 1rem;
    line-height: 1.2;
  }
  small {
    max-width: 10rem;
    margin-top: 3px;
    color: var(--muted);
    font-size: 0.78rem;
    line-height: 1.2;
    text-wrap: balance;
  }
  .pill {
    max-width: 100%;
    margin-top: 0.4rem;
  }
  .dots {
    display: flex;
    gap: 8px;
    margin-top: 0.4rem;
  }
  i {
    width: 9px;
    height: 9px;
    border: 1.5px solid var(--accent);
    border-radius: 50%;
  }
  i.on {
    background: var(--accent);
  }
  @media (forced-colors: active) {
    i.on {
      border-color: CanvasText;
      background: CanvasText;
      forced-color-adjust: none;
    }
  }
  .undo {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: center;
    gap: 0.75rem;
    font-weight: 600;
  }
  .undo.shown {
    margin: 0.25rem 0;
  }
  .notes {
    text-align: center;
  }
  .notes p {
    margin: 0.25rem 0 0.5rem;
  }
</style>
