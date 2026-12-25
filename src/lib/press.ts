// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

// Buttons that change her data, and may put another button in the same place.
import { tick } from 'svelte'

let locked = false

// The second tap of a double tap is ignored, on any such button. `change` says whether it changed anything.
export async function once(change: () => Promise<boolean>): Promise<void> {
  if (locked) return
  locked = true
  let changed = false
  try {
    changed = await change()
  } finally {
    if (changed) setTimeout(() => (locked = false), 500)
    else locked = false
  }
}

// For after the control she used has gone: the circle is always there.
export async function focusCircle(): Promise<void> {
  await tick()
  document.getElementById('circle')?.focus()
}
