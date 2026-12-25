// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

// What the screens read and change: the document, today, and everything calculated from them.
import { analyse, type Analysis } from '../cycle/analyse.ts'
import { today as localToday } from '../cycle/dates.ts'
import { emptyDoc, type Doc } from '../cycle/types.ts'
import { CHANNEL, edit, load, meta } from './db.ts'

const hasEntries = (doc: Doc) => doc.periods.length > 0 || Object.keys(doc.days).length > 0

async function askToPersist() {
  if (!navigator.storage?.persist || (await meta.get('persistentStorage')) !== undefined) return
  await meta.set('persistentStorage', await navigator.storage.persist())
}

export function createStore() {
  let doc = $state.raw(emptyDoc())
  let today = $state(localToday())
  let selected = $state(localToday())
  let ready = $state(false)
  let loadError = $state.raw<Error | null>(null)
  let saveError = $state.raw<Error | null>(null)
  const analysis: Analysis = $derived(analyse(doc, today))

  let asking = false

  // Saves and reloads run one after another, so an older read never replaces a newer one.
  let tail: Promise<unknown> = Promise.resolve()
  function queue<T>(job: () => Promise<T>): Promise<T> {
    const result = tail.then(job)
    tail = result.catch(() => {})
    return result
  }

  const reload = () =>
    queue(async () => {
      try {
        doc = (await load()) ?? emptyDoc()
        loadError = null
        ready = true
      } catch (e) {
        loadError = e as Error
      }
    })

  // Another tab, or a restore or wipe in this one, wrote the document.
  new BroadcastChannel(CHANNEL).onmessage = reload
  void reload()

  return {
    get doc() {
      return doc
    },
    get analysis() {
      return analysis
    },
    get ready() {
      return ready
    },
    get loadError() {
      return loadError
    },
    get saveError() {
      return saveError
    },
    get today() {
      return today
    },
    set today(date: string) {
      today = date
    },
    get selected() {
      return selected
    },
    set selected(date: string) {
      selected = date
    },
    // True once it is stored. On false the document is unchanged, so the caller keeps what she typed.
    save: (change: (doc: Doc) => void): Promise<boolean> =>
      queue(async () => {
        try {
          doc = await edit(change)
          saveError = null
        } catch (e) {
          saveError = e as Error
          return false
        }
        // Not part of the save: a refusal here loses nothing.
        if (!asking && hasEntries(doc)) {
          asking = true
          askToPersist()
            .catch((e: unknown) => console.warn('persistent storage', (e as Error).name))
            .finally(() => (asking = false))
        }
        return true
      }),
  }
}

export const app = createStore()
