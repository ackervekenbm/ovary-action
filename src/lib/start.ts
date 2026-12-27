// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

// Where first start stands, and whether this tab may be used at all.

type Browser = { userAgent: string; maxTouchPoints?: number; standalone?: boolean }

// Other browsers on these devices name themselves, and an app's built-in browser lacks the version.
export const isSafari = (userAgent: string): boolean =>
  /Version\/[\d.]+.*Safari\//.test(userAgent) && !/CriOS|FxiOS|EdgiOS|OPiOS/.test(userAgent)

// Any browser on an iPhone or iPad, outside the home screen app: that app keeps its own data, so entries
// made here would not follow.
export function needsHomeScreen(nav: Browser, standaloneDisplay: boolean): boolean {
  if (standaloneDisplay || nav.standalone) return false
  const apple = /iPhone|iPad|iPod/.test(nav.userAgent) || (/Macintosh/.test(nav.userAgent) && nav.maxTouchPoints! > 1)
  return apple
}

export const steps = ['language', 'home', 'how', 'theme', 'past', 'code'] as const
export type Step = (typeof steps)[number]

// The step to show, or null when first start is over or was never needed.
export function resumeAt(s: { started?: boolean; step?: Step; hasData: boolean; blocked: boolean }): Step | null {
  if (s.started || (!s.step && s.hasData)) return null
  if (s.blocked && !s.hasData) return s.step ? 'home' : 'language'
  return s.step === 'home' ? 'how' : (s.step ?? 'language')
}
