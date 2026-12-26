// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

// Another release of the app: every module of ours gets one line more, so every hashed file has another name, as
// after a real change. 'broken' and 'broken2' also throw while starting.
import { defineConfig, mergeConfig } from 'vite'
import base from '../vite.config.ts'

const name = process.env.RELEASE!

export default mergeConfig(
  base,
  defineConfig({
    plugins: [
      {
        name: 'e2e-release',
        transform(code, id) {
          if (!id.includes('/src/') || id.includes('node_modules') || id.includes('service-worker')) return
          if (/(\.css$|lang\.css)/.test(id)) return `${code}\n:root { --release: ${name} }`
          const broken = name.startsWith('broken') && id.endsWith('/routes/+layout.ts')
          const fault = broken ? `\nif (typeof window !== 'undefined') throw new Error('broken release')` : ''
          return `${code}\n;globalThis.release = '${name}'${fault}`
        },
      },
    ],
  }),
)
