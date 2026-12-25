// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

// What the screens show about backups. `meta` does not announce its changes, so they ask after each action.
import { backupNow, backupStatus, finishDelete } from './client.ts'

let status = $state.raw<Awaited<ReturnType<typeof backupStatus>>>()
let removed = $state(false)

export const backups = {
  get status() {
    return status
  },
  // Old backups waiting for removal went just now.
  get removed() {
    return removed
  },
  set removed(value: boolean) {
    removed = value
  },
  async refresh(): Promise<void> {
    status = await backupStatus().catch(() => status)
  },
  // On opening only, never from a save: version dates must not show which days she logged something.
  async open(): Promise<void> {
    await this.refresh()
    if (await finishDelete()) removed = true
    await backupNow()
    await this.refresh()
  },
}
