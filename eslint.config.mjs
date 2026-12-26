// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

import js from '@eslint/js'
import svelte from 'eslint-plugin-svelte'
import { defineConfig } from 'eslint/config'
import globals from 'globals'
import tseslint from 'typescript-eslint'

export default defineConfig(
  { ignores: ['.svelte-kit', 'build', 'node_modules', 'data', 'coverage', 'test-results', 'playwright-report', '.e2e'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  ...svelte.configs.recommended,
  {
    files: ['**/*.svelte', '**/*.svelte.ts'],
    languageOptions: { parserOptions: { parser: tseslint.parser, extraFileExtensions: ['.svelte'] } },
  },
  {
    files: ['**/*.{ts,svelte}', 'scripts/**/*.mjs'],
    languageOptions: {
      // The last three are build facts, from `define` in vite.config.ts.
      globals: { ...globals.browser, ...globals.node, __BUILD_SHA__: 'readonly', __BUILD_TIME__: 'readonly', __REPO__: 'readonly' },
    },
  },
)
