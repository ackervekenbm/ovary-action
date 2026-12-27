// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

import { describe, expect, it } from 'vitest'
import { isSafari, needsHomeScreen, resumeAt } from './start.ts'

const iphone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)'
const safari = `${iphone} Version/18.1 Mobile/15E148 Safari/604.1`
const ipad = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15'
const android = 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36'

describe('needsHomeScreen', () => {
  it.each([
    ['iPhone Safari in a tab', { userAgent: safari }, false, true],
    ['an iPad posing as a Mac', { userAgent: ipad, maxTouchPoints: 5 }, false, true],
    ['a browser inside another app', { userAgent: `${iphone} Mobile/15E148` }, false, true],
    ['the installed app', { userAgent: safari, standalone: true }, false, false],
    ['display-mode standalone', { userAgent: safari }, true, false],
    ['Chrome on iPhone', { userAgent: `${iphone} CriOS/131.0 Mobile/15E148 Safari/604.1` }, false, true],
    ['Firefox on iPhone', { userAgent: `${iphone} FxiOS/133.0 Mobile/15E148 Safari/605.1.15` }, false, true],
    ['Safari on a Mac', { userAgent: ipad, maxTouchPoints: 0 }, false, false],
    ['Android', { userAgent: android }, false, false],
  ])('%s', (_, nav, standalone, expected) => expect(needsHomeScreen(nav, standalone)).toBe(expected))
})

describe('isSafari', () => {
  it.each([
    [safari, true],
    [ipad, true],
    [`${iphone} CriOS/131.0 Mobile/15E148 Safari/604.1`, false],
    [`${iphone} Version/18.1 EdgiOS/131.0 Mobile/15E148 Safari/604.1`, false],
    [`${iphone} Mobile/15E148`, false],
  ])('%s: %s', (userAgent, expected) => expect(isSafari(userAgent)).toBe(expected))
})

describe('resumeAt', () => {
  const at = (s: Partial<Parameters<typeof resumeAt>[0]>) => resumeAt({ hasData: false, blocked: false, ...s })

  it('starts with the language, and is over once done', () => {
    expect(at({})).toBe('language')
    expect(at({ started: true, step: 'code', blocked: true })).toBeNull()
  })

  it('continues where it was left', () => {
    expect(at({ step: 'theme' })).toBe('theme')
    expect(at({ step: 'past', hasData: true })).toBe('past')
    expect(at({ step: 'code' })).toBe('code')
  })

  it('never takes a phone with data into a flow that was not under way', () => {
    expect(at({ hasData: true })).toBeNull()
    expect(at({ hasData: true, blocked: true })).toBeNull()
  })

  it('stops at the home screen step in a Safari tab', () => {
    expect(at({ blocked: true })).toBe('language')
    expect(at({ blocked: true, step: 'how' })).toBe('home')
  })
})
