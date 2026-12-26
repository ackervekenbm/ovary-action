// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

// iOS follows the phone's text size only through the font -apple-system-body; 17 px is its default. From 1, so that
// targets stay 44 px, to 2, above which chips and the doctor's table are cut.
export const rootSize = (measured: number): number => 16 * (measured > 0 ? Math.min(Math.max(measured / 17, 1), 2) : 1)

// Sets the root size from the phone's text size. Nothing happens anywhere but on iOS, and it never stops the app.
export function followTextSize(): void {
  try {
    if (!CSS.supports('font', '-apple-system-body') || !CSS.supports('-webkit-touch-callout', 'default')) return
    const probe = document.createElement('p')
    probe.style.font = '-apple-system-body'
    document.body.append(probe)
    const size = rootSize(parseFloat(getComputedStyle(probe).fontSize))
    probe.remove()
    document.documentElement.style.fontSize = size === 16 ? '' : `${size}px`
  } catch {
    // The approved size stays.
  }
}
