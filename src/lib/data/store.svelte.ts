// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

// What the screens read and change: the document, today, and everything calculated from them.
import { analyse, type Analysis } from '../cycle/analyse.ts'
import { addDays, today as localToday } from '../cycle/dates.ts'
import { emptyDoc, type Doc } from '../cycle/types.ts'
import { channel, edit, load, meta } from './db.ts'

const hasEntries = (doc: Doc) => doc.periods.length > 0 || Object.keys(doc.days).length > 0

async function askToPersist() {
  if (!navigator.storage?.persist || (await meta.get('persistentStorage')) === true) return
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

  // Once per opening: a browser that refused may agree another day.
  let asked = false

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

  // Another tab wrote the document. A channel does not hear itself, so this tab's own writes are not read twice:
  // what writes past the store here calls `reload`.
  channel.addEventListener('message', reload)
  void reload()

  // The date moves on while the app stays open. A selected "today" moves with it.
  function refresh() {
    const now = localToday()
    if (now === today) return
    if (selected === today) selected = now
    today = now
  }
  // A suspended phone does not run timers, so also look when the app comes back.
  globalThis.document?.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') refresh()
  })
  function atMidnight() {
    // Without a zone this parses as local time.
    const midnight = Date.parse(`${addDays(localToday(), 1)}T00:00:00`)
    setTimeout(() => {
      refresh()
      atMidnight()
    }, midnight - Date.now())
  }
  atMidnight()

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
    get selected() {
      return selected
    },
    set selected(date: string) {
      selected = date
    },
    // For a screen that finds it is behind, before the other tab's message has arrived.
    reload,
    // Once the saves and reloads asked for so far are over.
    settled: (): Promise<void> => queue(async () => {}),
    // True once it is stored. On false the document is unchanged, so the caller keeps what was typed.
    // `asOf` lets a later date back in, to undo taking it out.
    save: (change: (doc: Doc) => void, asOf?: string): Promise<boolean> =>
      queue(async () => {
        try {
          doc = await edit(change, asOf)
          // The document was just read, so an earlier failure to read it has passed.
          saveError = loadError = null
        } catch (e) {
          saveError = e as Error
          return false
        }
        // Not part of the save: a refusal here loses nothing.
        if (!asked && hasEntries(doc)) {
          asked = true
          askToPersist().catch((e: unknown) => {
            asked = false
            console.warn('persistent storage', (e as Error).name)
          })
        }
        return true
      }),
  }
}

export const app = createStore()
