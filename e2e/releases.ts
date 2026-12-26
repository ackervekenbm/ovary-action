// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

// Before the tests: the releases they update to, built in the order they would come out.
import { execFileSync } from 'node:child_process'

export default function () {
  for (const name of ['next', 'third', 'broken', 'broken2'])
    execFileSync('npx', ['vite', 'build', '--config', 'e2e/release.config.ts', '--logLevel', 'error'], {
      stdio: 'inherit',
      env: { ...process.env, RELEASE: name, BUILD_OUT: `.e2e/${name}` },
    })
}
