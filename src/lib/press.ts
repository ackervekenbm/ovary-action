// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

// Buttons that change the data, and may put another button in the same place.
import { tick } from 'svelte'

let saving = false
let waiting: ReturnType<typeof setTimeout> | undefined

// The second tap of a double tap is ignored, on any such button. `change` says whether it changed anything.
// Undo is `atOnce`: it may be pressed straight away, though never while something is still being saved.
export async function once(change: () => Promise<boolean>, atOnce = false): Promise<void> {
  if (saving || (waiting && !atOnce)) return
  saving = true
  let changed = false
  try {
    changed = await change()
  } finally {
    saving = false
    if (changed) {
      clearTimeout(waiting)
      waiting = setTimeout(() => (waiting = undefined), 500)
    }
  }
}

// For after the control just used has gone: the circle is always there.
export async function focusCircle(): Promise<void> {
  await tick()
  document.getElementById('circle')?.focus()
}
