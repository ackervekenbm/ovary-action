// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

import adapter from '@sveltejs/adapter-node'
import { sveltekit } from '@sveltejs/kit/vite'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [
    sveltekit({
      compilerOptions: {
        // Force runes mode for the project, except for libraries. Can be removed in svelte 6.
        runes: ({ filename }) => (filename.split(/[/\\]/).includes('node_modules') ? undefined : true),
      },
      // The browser tests make a second build beside the first, to try an update.
      adapter: adapter({ out: process.env.BUILD_OUT || 'build' }),
      // One cached page must be able to start any route, so assets are never relative to it.
      paths: { relative: false },
      // Nothing from any other origin. SvelteKit adds a nonce for its own inline script.
      csp: {
        directives: {
          'default-src': ['self'],
          'script-src': ['self'],
          // Svelte writes style attributes.
          'style-src': ['self', 'unsafe-inline'],
          'img-src': ['self', 'data:'],
          'connect-src': ['self'],
          'object-src': ['none'],
          'base-uri': ['none'],
          'frame-ancestors': ['none'],
          'form-action': ['self'],
        },
      },
    }),
  ],
  // For the About page. The image build passes these; a local build is a development build.
  define: {
    __BUILD_SHA__: JSON.stringify(process.env.COMMIT_SHA || 'dev'),
    __BUILD_TIME__: JSON.stringify(process.env.BUILD_TIME || ''),
    __REPO__: JSON.stringify(process.env.GITHUB_REPOSITORY || 'ackervekenbm/ovary-action'),
  },
  test: { include: ['src/**/*.test.ts'] },
})
