// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

// First start: which step is showing. Kept in `meta`, so no backup carries it.
import { backupStatus } from './backup/client.ts'
import { meta } from './data/db.ts'
import { needsHomeScreen, resumeAt, type Step } from './start.ts'

// Undefined until it is known, null once the app itself is showing.
let step = $state<Step | null>()

const blocked = () => needsHomeScreen(navigator, matchMedia('(display-mode: standalone)').matches)

export const gate = {
  get step() {
    return step
  },
  get blocked() {
    return blocked()
  },
  async load(hasData: boolean): Promise<void> {
    try {
      const [started, saved] = await Promise.all([meta.get<boolean>('started'), meta.get<Step>('startStep')])
      const next = resumeAt({ started, step: saved, hasData, blocked: blocked() })
      if (next === null && !started) await meta.set('started', true)
      step = next
    } catch {
      // If it cannot be read, show the app rather than a blank screen.
      step = null
    }
  },
  go(next: Step): void {
    step = next
    // The first two are worked out again each time; losing the note only repeats a step.
    if (next !== 'language' && next !== 'home') void meta.set('startStep', next).catch(() => {})
  },
  // First start only ends once a code is stored and has been typed back, however this was reached.
  async finish(): Promise<void> {
    if (!(await backupStatus().catch(() => null))?.confirmed) return this.go('code')
    await meta.setAll({ started: true, startStep: undefined }).catch(() => {})
    step = null
  },
}
