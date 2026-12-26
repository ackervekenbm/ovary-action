<!-- Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
     SPDX-License-Identifier: AGPL-3.0-or-later -->

<script lang="ts">
  import Choice from '#lib/components/Choice.svelte'
  import { monthsBefore } from '#lib/cycle/dates.ts'
  import { app } from '#lib/data/store.svelte.ts'
  import { fmtDate, fmtRange, language, m, openPeriod } from '#lib/i18n/index.svelte.ts'
  import { rangeProblem, summary, type Summary } from '#lib/summary.ts'

  // All of this starts afresh every time the page opens, so notes and sex are off again.
  let months = $state(6)
  let own = $state({ from: '', to: '' })
  let notes = $state(false)
  let sex = $state(false)

  const from = $derived(months ? monthsBefore(app.today, months) : own.from)
  const to = $derived(months ? app.today : own.to)
  const problem = $derived(rangeProblem(from, to, app.today))
  const s = $derived(problem ? null : summary(app.doc, from, to, { notes, sex }, app.today))

  const presets = $derived([
    [3, m.doctor.threeMonths],
    [6, m.doctor.sixMonths],
    [12, m.doctor.oneYear],
    [0, m.doctor.ownDates],
  ] as const)

  function pick(next: number) {
    if (!next) own = { from, to }
    months = next
  }
  function type(end: 'from' | 'to', value: string) {
    own = { from, to, [end]: value }
    months = 0
  }

  // A short Polish month, as in "18 maj 2026", reads as a mistake, so Polish gets numbers.
  const date = (d: string) => fmtDate(d, language() === 'pl' ? 'numeric' : 'shortYear')
  const dates = (list: string[]) => list.map(date).join('; ')

  function bleeding(r: Summary['rows'][number]) {
    if (r.period === 'ended') return m.common.days(r.bleeding!)
    const [what, known] = openPeriod(r.period === 'ongoing', r, date)
    const running = r.soFar ? `${what}, ${m.doctor.atLeast(r.soFar)}` : what
    return known ? `${running} (${known})` : running
  }
  function length(r: Summary['rows'][number], to: string) {
    if (r.length !== undefined) return m.common.days(r.length)
    return r.day ? m.doctor.dayRunning(r.day) : m.doctor.notComplete(date(to))
  }
  function regularity(s: Summary) {
    const r = s.regularity
    const label =
      r === 'tooFew'
        ? m.doctor.regularityTooFew
        : r === 'unlabelled'
          ? m.doctor.regularityUnlabelled
          : r === 'longRange'
            ? m.doctor.longRange
            : m.doctor[s.provisional ? (`${r}SoFar` as const) : r]
    const counts = `(${m.doctor.counts(s.counted, s.leftOut)})`
    if (r === 'tooFew') return `${label} ${counts}`
    const limit = r === 'regular' || r === 'irregular' ? `, ${m.doctor.limit(s.limit)}` : ''
    return `${label}; ${m.doctor.spread(s.longest! - s.shortest!)}${limit} ${counts}`
  }
</script>

<svelte:head><title>{m.doctor.title} · {m.common.appName}</title></svelte:head>

<div class="noprint">
  <h1>{m.doctor.title}</h1>
  <fieldset>
    <legend class="sr">{m.doctor.range}</legend>
    {#each presets as [value, label] (value)}
      <Choice type="radio" name="range" {label} checked={months === value} onpick={() => pick(value)} />
    {/each}
  </fieldset>
  <div class="dates">
    <label>{m.doctor.from}<input type="date" value={from} max={app.today} oninput={(e) => type('from', e.currentTarget.value)} /></label>
    <label>{m.doctor.to}<input type="date" value={to} max={app.today} oninput={(e) => type('to', e.currentTarget.value)} /></label>
  </div>
  <label class="switch">{m.doctor.includeNotes}<input type="checkbox" role="switch" bind:checked={notes} /></label>
  <label class="switch">{m.doctor.includeSex}<input type="checkbox" role="switch" bind:checked={sex} /></label>
</div>

{#if problem}
  <p class="problem" role="alert">{m.doctor.badDates[problem]}</p>
{:else if s}
  {#snippet fact(title: string, text: string)}
    <p><b>{title}:</b> {text || m.doctor.noneLogged}</p>
  {/snippet}
  <article class="paper">
    <h2>{m.doctor.paperTitle}</h2>
    <p class="span">{fmtRange(s.from, s.to, 'full')} · {m.doctor.asOf(fmtDate(app.today, 'full'))}</p>
    {#if s.birthYear}{@render fact(m.doctor.age, m.doctor.ageValue(s.age!, s.birthYear))}{/if}
    {@render fact(m.doctor.birthControlNow, s.birthControl ? m.settings.birthControl[s.birthControl] : m.settings.notSet)}
    {@render fact(
      m.doctor.lastPeriod,
      !s.lastPeriod
        ? ''
        : s.doubtedAfter
          ? m.doctor.uncertain(date(s.lastPeriod), date(s.doubtedAfter))
          : date(s.lastPeriod),
    )}

    {#if s.rows.length}
      <!-- Scrolls only when very large text does not fit. -->
      <!-- svelte-ignore a11y_no_noninteractive_tabindex (so that the keyboard can scroll it) -->
      <div class="scroll" role="region" aria-label={m.doctor.table} tabindex="0">
        <table>
          <thead>
            <tr>
              <th>{m.doctor.colStart}</th>
              <th>{m.doctor.colBleeding}</th>
              <th>{m.doctor.colCycle}</th>
              <th>{m.doctor.colFlow}</th>
            </tr>
          </thead>
          <tbody>
            {#each s.rows as r (r.start)}
              <tr>
                <td>{date(r.start)}</td>
                <td>{bleeding(r)}</td>
                <td>{length(r, s.to)}{#if r.length !== undefined && !r.counted}<br />{m.insights.notCounted} *{/if}</td>
                <td>{r.flow ? m.log.flow[r.flow] : m.doctor.notLogged}</td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    {:else}
      <p>{m.doctor.noPeriods}</p>
    {/if}
    {#if s.earlier}
      <p>
        {m.doctor.earlier(
          date(s.earlier.start),
          bleeding(s.earlier),
          s.earlier.flow ? m.log.flow[s.earlier.flow].toLowerCase() : m.doctor.notLogged,
        )}
      </p>
    {/if}
    {#if s.leftOut}<p class="small">* {m.doctor.notCountedNote}</p>{/if}
    {#if s.rows.length}<p class="small">{m.doctor.rowsNote}</p>{/if}

    {@render fact(
      m.doctor.cycleLength,
      s.counted
        ? m.doctor.lengthSummary(s.shortest!, s.median!, s.longest!)
        : m.doctor.noFullCycle,
    )}
    {@render fact(m.doctor.regularity, regularity(s))}
    {@render fact(m.doctor.between, s.between.map((b) => `${date(b.date)} (${m.log.flow[b.flow].toLowerCase()})`).join('; '))}
    {@render fact(m.doctor.afterSex, dates(s.afterSex))}
    {@render fact(m.doctor.symptoms, s.symptoms.map((x) => m.doctor.symptomCount(m.log.symptoms[x.symptom], x.days)).join('; '))}
    {@render fact(
      m.doctor.painStopped,
      s.painStopped.length ? `${m.common.days(s.painStopped.length)} (${dates(s.painStopped)})` : '',
    )}
    <p><b>{m.doctor.patternsTitle}:</b> {s.patterns.length ? '' : m.doctor.noPatterns}</p>
    <ul>
      {#each s.patterns as p (p.when + p.what)}
        <li>{m.doctor.pattern(p)}</li>
      {/each}
    </ul>
    {@render fact(
      m.doctor.pauses,
      s.pauses
        .map((p) =>
          p.to
            ? m.doctor.pauseSpan(m.pause.reasons[p.reason], date(p.from), date(p.to))
            : m.doctor.pauseOpen(m.pause.reasons[p.reason], date(p.from)),
        )
        .join('; '),
    )}
    <!-- Left out, it says so whatever is logged: that reveals nothing, and a doctor can ask. -->
    {#if s.sex}
      {@render fact(m.doctor.emergencyPill, dates(s.pills))}
      {@render fact(m.doctor.sex, dates(s.sex))}
    {:else}
      <p>{m.doctor.sexLeftOut}</p>
    {/if}
    <p>{m.doctor.moodLeftOut}</p>
    {#if !s.notes}
      <p>{m.doctor.notesLeftOut}</p>
    {:else}
      <p><b>{m.doctor.notes}:</b> {s.notes.length ? '' : m.doctor.noneLogged}</p>
      <ul>
        {#each s.notes as n (n.date)}
          <li><b>{date(n.date)}</b> <span>{n.text}</span></li>
        {/each}
      </ul>
    {/if}
    <p class="small">{m.doctor.footer} {m.doctor.noneNote}</p>
  </article>
{/if}

<div class="noprint print">
  <button type="button" class="pill" disabled={!s} onclick={() => window.print()}>{m.doctor.print}</button>
</div>

<style>
  h1 {
    font-size: min(1.625rem, 9vw);
  }
  fieldset {
    display: flex;
    flex-wrap: wrap;
    gap: 0.375rem;
    min-width: 0;
    margin: 0.75rem 0 0;
    padding: 0;
    border: 0;
  }
  fieldset :global(label) {
    flex-grow: 0;
  }
  .dates {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem 0.75rem;
    margin: 0.75rem 0;
  }
  .dates label {
    flex: 1 1 8.5rem;
    min-width: 0;
    font-size: 0.8125rem;
    font-weight: 600;
  }
  .dates input {
    /* Not block: that switches off WebKit's own centring of the date. */
    display: flex;
    width: 100%;
    min-width: 0;
    min-height: 2.75rem;
    padding: 0.25rem 0.5rem;
    border: 1.5px solid var(--muted);
    border-radius: 0.75rem;
    background: var(--bg);
    color: inherit;
    /* Very large text must still leave room for the year. */
    font: 400 min(max(1rem, 16px), 7.5vw) system-ui, sans-serif;
  }
  .problem {
    font-weight: 650;
  }
  /* Paper: black on white in every theme, also in the dark. */
  .paper {
    margin-top: 0.75rem;
    padding: 0.875rem 0.625rem;
    border: 1px solid #c8c8c8;
    border-radius: 0.5rem;
    background: #ffffff;
    color: #111111;
    font-size: 0.8125rem;
  }
  h2 {
    font-size: min(1.2rem, 7vw);
  }
  p {
    margin: 0.375rem 0 0;
  }
  .span {
    margin: 0.125rem 0 0.5rem;
  }
  .scroll {
    overflow-x: auto;
  }
  table {
    width: 100%;
    margin-top: 0.625rem;
    border-collapse: collapse;
    font-variant-numeric: tabular-nums;
  }
  th,
  td {
    padding: 0.2rem 0.25rem 0.2rem 0;
    border-bottom: 1px solid #c8c8c8;
    text-align: left;
    vertical-align: top;
  }
  th {
    font-size: 0.92em;
    hyphens: auto;
    border-bottom-color: #111111;
    vertical-align: bottom;
  }
  ul {
    margin: 0.25rem 0 0;
    padding: 0;
    list-style: none;
  }
  li {
    margin-top: 0.25rem;
    break-inside: avoid;
  }
  li span {
    white-space: pre-wrap;
  }
  .small {
    margin-top: 0.625rem;
    font-size: 0.75rem;
  }
  .print {
    margin-top: 0.75rem;
  }
  .print button {
    width: 100%;
  }
  @media print {
    .paper {
      margin: 0;
      padding: 0;
      border: 0;
      font-size: 10pt;
    }
    .small {
      font-size: 8.5pt;
    }
    .scroll {
      overflow: visible;
    }
    thead {
      display: table-header-group;
    }
    tr {
      break-inside: avoid;
    }
  }
</style>
