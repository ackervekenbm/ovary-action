// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

// Tells the other tabs that everything was deleted, so they forget what they hold too. The tab that posts
// does not hear itself.
const channel = new BroadcastChannel('ovary-action wiped')

export const announceWipe = (): void => channel.postMessage('wiped')
let gone = false
// This tab holds what was deleted: nothing may ask the user to stay or try to keep it.
export const isGone = (): boolean => gone
export const onWiped = (then: () => void): void => {
  channel.onmessage = () => {
    gone = true
    then()
  }
}
