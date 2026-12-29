<!-- Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
     SPDX-License-Identifier: AGPL-3.0-or-later -->

<!-- Restoring, from the server or a saved file: find, look, then replace. `onrestored` is for first start. -->
<script lang="ts">
  import { CodeNotStoredError, listBackups, restore, restoreFile, type Found, type Version } from '#lib/backup/client.ts'
  import { parseCode } from '#lib/backup/code.ts'
  import { DamagedError } from '#lib/backup/crypto.ts'
  import { restoreMessage } from '#lib/backup/message.ts'
  import { backups } from '#lib/backup/status.svelte.ts'
  import { undoReplace } from '#lib/data/db.ts'
  import { overview } from '#lib/data/forms.ts'
  import { app } from '#lib/data/store.svelte.ts'
  import { finished } from '#lib/finished.svelte.ts'
  import { fmtDate, fmtTime, m } from '#lib/i18n/index.svelte.ts'
  import { once } from '#lib/press.ts'
  import FilePicker from './FilePicker.svelte'

  let { onrestored }: { onrestored?: (problem?: string) => void } = $props()

  const id = $props.id()
  let code = $state('')
  let busy = $state(false)
  let problem = $state('')
  let versions = $state.raw<Version[]>([])
  let found = $state.raw<Found>()
  let done = $state<'' | 'restored' | 'undone'>('')
  let undoable = $state(false)

  const has = () => app.doc.periods.length > 0 || Object.keys(app.doc.days).length > 0
  const preview = $derived(found && overview(found.doc))
  // About what was typed, rather than about the server or the file.
  const badCode = $derived([m.restore.badCode, m.restore.notFound, m.restore.wrongCode].includes(problem))

  // Offered over a load error that may have passed. Then the entries are fine and stay: the layout shows them.
  async function mended() {
    if (!app.loadError) return false
    await app.reload()
    return !app.loadError
  }

  // Only the last thing asked for counts: an earlier answer may come after it.
  let turn = 0
  async function look(work: () => Promise<{ found: Found; versions?: Version[] }>) {
    const mine = ++turn
    if ((await mended()) || mine !== turn) return
    found = undefined
    done = problem = ''
    if (!parseCode(code)) return void (problem = m.restore.badCode)
    busy = true
    try {
      const answer = await work()
      if (mine !== turn) return
      found = answer.found
      versions = answer.versions ?? versions
    } catch (e) {
      if (mine !== turn) return
      problem = restoreMessage(e)
    }
    busy = false
    // A problem is an alert already.
    // Not `preview`: the page may have been left, and a closed page's $derived no longer counts.
    const seen = found && overview(found.doc)
    await finished(seen && [m.restore.preview(seen.periods, seen.entries), has() ? m.restore.replaces : ''].join(' '))
  }

  // What was found belongs to the code that was typed.
  function retyped() {
    turn++
    busy = false
    found = undefined
    versions = []
    problem = ''
  }

  function find(event: SubmitEvent) {
    event.preventDefault()
    versions = []
    void look(async () => {
      const list = await listBackups(code)
      return { found: await restore(code, list[0]?.id), versions: list }
    })
  }

  const pick = (id: string) => void look(async () => ({ found: await restore(code, id) }))

  async function file(chosen: File) {
    const text = chosen.size <= 20_000_000 ? chosen.text() : undefined
    versions = []
    await look(async () => {
      if (!text) throw new DamagedError()
      return { found: await restoreFile(code, await text) }
    })
  }

  const apply = () =>
    once(async () => {
      if (await mended()) return false
      problem = ''
      const before = has()
      try {
        await app.settled()
        await found!.apply()
      } catch (e) {
        problem = restoreMessage(e)
        // The entries are back all the same.
        if (!(e instanceof CodeNotStoredError)) return false
      }
      await app.reload()
      await backups.refresh()
      found = undefined
      versions = []
      done = 'restored'
      undoable = before
      if (!before) onrestored?.(problem)
      await finished()
      return true
    })

  const undo = () =>
    once(async () => {
      try {
        await undoReplace()
      } catch (e) {
        problem = restoreMessage(e)
        return false
      }
      await app.reload()
      done = 'undone'
      await finished()
      return true
    }, true)
</script>

<div class="stack">
  <form class="stack" onsubmit={find}>
    <label>
      {m.restore.code}
      <input
        class="field"
        bind:value={code}
        oninput={retyped}
        autocomplete="off"
        autocapitalize="characters"
        spellcheck="false"
        aria-invalid={badCode ? 'true' : undefined}
        aria-describedby={problem ? id : undefined}
      />
    </label>
    {#if problem}<p {id} class="wrong" role="alert">{problem}</p>{/if}
    <!-- On first start, one main button at a time. -->
    {#if !(onrestored && preview)}
      <button class="pill" disabled={busy}>{busy ? m.restore.working : m.restore.find}</button>
    {/if}
  </form>
  {#if !(onrestored && preview)}
    <FilePicker label={m.restore.chooseFile} onpick={file} quiet={!!onrestored} />
  {/if}
  {#if versions.length > 1}
    <label>
      {m.restore.chooseVersion}
      <select class="field" onchange={(e) => pick(e.currentTarget.value)}>
        {#each versions as v (v.id)}<option value={v.id}>{fmtTime(v.time)}</option>{/each}
      </select>
    </label>
  {/if}
  {#if preview}
    <div class="card stack">
      <p>{m.restore.preview(preview.periods, preview.entries)}</p>
      {#if preview.from}<p>{m.restore.range(fmtDate(preview.from, 'full'), fmtDate(preview.to!, 'full'))}</p>{/if}
      {#if has()}<p>{m.restore.replaces}</p>{/if}
      <button type="button" class="pill" onclick={apply}>{m.restore.confirm}</button>
    </div>
  {/if}
  <p role="status">{done === 'restored' ? m.restore.restored : done === 'undone' ? m.restore.undone : ''}</p>
  {#if done === 'restored' && undoable}
    <div class="buttons">
      <button type="button" class="ghost" onclick={undo}>{m.restore.undo}</button>
      {#if onrestored}<button type="button" class="pill" onclick={() => onrestored(problem)}>{m.common.next}</button>{/if}
    </div>
  {/if}
</div>

<style>
  form,
  .card {
    width: 100%;
    margin: 0;
  }
  p:empty {
    display: none;
  }
</style>
