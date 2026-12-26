// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

// Screens holding typed text that is not stored yet, so that an update can store it before it reloads.
const holders = new Set<() => Promise<boolean>>()

// Call the result when the screen goes.
export function holdsText(flush: () => Promise<boolean>): () => void {
  holders.add(flush)
  return () => void holders.delete(flush)
}

// False if something could not be stored.
export const flushText = async (): Promise<boolean> =>
  (await Promise.all([...holders].map((flush) => flush()))).every(Boolean)
