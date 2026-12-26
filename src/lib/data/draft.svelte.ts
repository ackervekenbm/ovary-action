// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

// What was changed on one day and is not stored yet. It stays on screen until storage confirms it,
// and every save sends all of it, so a failed change goes again with the next one.
import type { DayEntry, Doc } from '../cycle/types.ts'
import { updateDay } from './days.ts'

export function createDraft(date: string, save: (change: (doc: Doc) => void) => Promise<boolean>) {
  let pending = $state.raw<Partial<DayEntry>>({})
  let failed = $state(false)
  let saved = $state(false)
  let timer: ReturnType<typeof setTimeout> | undefined

  // False when it could not be stored. Saves run in the order they were asked for.
  async function flush(): Promise<boolean> {
    clearTimeout(timer)
    const sending = pending
    if (!Object.keys(sending).length) return true
    const ok = await save((d) => updateDay(d, date, sending))
    failed = !ok
    // Anything changed meanwhile has its own save coming.
    if (ok && pending === sending) {
      pending = {}
      saved = true
    }
    return ok
  }

  function change(patch: Partial<DayEntry>) {
    pending = { ...pending, ...patch }
    saved = false
  }

  return {
    get pending() {
      return pending
    },
    get unsaved() {
      return Object.keys(pending).length > 0
    },
    get failed() {
      return failed
    },
    get saved() {
      return saved
    },
    set(patch: Partial<DayEntry>): Promise<boolean> {
      change(patch)
      return flush()
    },
    // A note is saved once typing pauses.
    type(note: string): void {
      change({ note })
      clearTimeout(timer)
      timer = setTimeout(flush, 600)
    },
    flush,
  }
}
