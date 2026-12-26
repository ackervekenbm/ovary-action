// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

// For after an action that may have taken away the control she used. The layout holds the line that says it.
import { tick } from 'svelte'

let said = $state('')

export const announced = (): string => said
export const forget = (): void => void (said = '')

// Focus goes to the page's heading, only if it is lost, so it never moves while she types. `result` is read out.
export async function finished(result = ''): Promise<void> {
  said = ''
  await tick()
  const at = document.activeElement
  if (!at || at === document.body || at.matches(':disabled')) {
    const heading = document.querySelector<HTMLElement>('main h1')
    if (heading) {
      heading.tabIndex = -1
      // She may be far down the page, looking at the result.
      heading.focus({ preventScroll: true })
    }
  }
  said = result
}
