// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

// Tells the other tabs that everything was deleted, so they forget what they hold too. The tab that posts
// does not hear itself.
const channel = new BroadcastChannel('ovary-action wiped')

export const announceWipe = (): void => channel.postMessage('wiped')
export const onWiped = (then: () => void): void => void (channel.onmessage = then)
