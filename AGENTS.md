# Ovary Action

A private, self-hosted **cycle tracker**. One SvelteKit 3 (Svelte 5, TypeScript)
package: a client-rendered app installed on a phone, which holds all data, and a
small server that serves it and stores backups the phone has encrypted.

## Verify every change

```bash
npm run build && npm test   # typecheck, lint, header check, app build, then vitest
npm run test:e2e            # after a change to screens, storage, backup or the worker
```

## Layout

```
src/routes/            screens; api/backup/ and healthz/ are the only server routes
src/service-worker/    offline use and updates
src/lib/cycle/         pure functions of (document, today); types.ts is the zod schema
src/lib/data/          db.ts (IndexedDB), migrate.ts, store.svelte.ts, csv.ts, demo.ts
src/lib/backup/        code.ts, crypto.ts, client.ts
src/lib/server/        host check, settings, backup files on disk
src/lib/i18n/          en.ts, pl.ts
src/lib/themes/        one folder per theme
e2e/  scripts/         browser tests; icons, banner, screenshots, header check
```

## Always

- Create a GitHub issue before starting work; one issue, one branch, one PR.
- Never push to `main`, and merge your own PR only when the maintainer asks.
- Update the README and these docs in the same PR as the change they describe.
- Never commit plans, specs, mockups or working screenshots.
- **Made-up data only,** in code, tests, screenshots, issues and chats. Never a
  real backup, export or recovery code. `.gitignore` covers `data/`, `*.csv`,
  `*.db*`, `*.ovary-backup*`, the JSON export
  (`ovary-action-*.json`) and `.env*` (all but `.env.example`); keep it so.

## Rules

- **Stored values are fixed codes,** never translated words.
- **Nothing calculated is stored.** Predictions come from the document and today.
- **Every word the user sees is in both languages** (`en.ts`, `pl.ts`).
- **Health texts** need a source in a comment beside them, and say what is
  typical ("some people notice"), never what is true of the reader.
- **A day is never called safe** (nor "bezpieczny"), there are no percentages,
  and a fertile estimate always says it is not contraception.
- **Never log what was entered:** no entries, tokens, codes, addresses or request
  bodies in any log, on the phone or the server.
- **No request to another origin.**
- Runtime `dependencies` are `idb` and `zod` only. Installs are script-free.
- Logged and predicted marks differ by shape as well as colour. Text contrast at
  least 4.5, targets at least 44 px, motion only under
  `prefers-reduced-motion: no-preference`.
- After an action that removes or disables the control used, call `finished()`
  (`#lib/finished.svelte.ts`): it moves a lost focus to the heading and reads the result out.
- Dates are local `YYYY-MM-DD` strings, never timestamps; today is the phone's.
- **Stored data and backups outlive releases.** Read
  [data.md](docs/agents/data.md) before touching the schema or `crypto.ts`.

## Code

- SvelteKit 3 is newer than most examples: check
  `https://svelte.dev/docs/kit/<page>/llms.txt` before using an API. Adapter,
  compiler options and the content policy are in `vite.config.ts`.
- Import from `src/lib/` as `#lib/...`, with the file extension.
- Tests sit next to the code (`foo.ts` -> `foo.test.ts`).

## Copyright headers

AGPL-3.0-or-later. Every tracked `.ts`, `.js`, `.mjs`, `.css` and `.svelte` file
starts with the two header lines; `npm run lint` checks it, and
`node scripts/check-headers.mjs --fix` adds them (to `git add`ed files).

## Read before you work on

- Issues, branches, commits, PRs: [docs/agents/git-workflow.md](docs/agents/git-workflow.md)
- README, docs, banner, screenshots: [docs/agents/documentation.md](docs/agents/documentation.md)
- Scripts, tests, CI, Docker: [docs/agents/build-and-release.md](docs/agents/build-and-release.md)
- Data, migrations, backups, themes, languages: [docs/agents/data.md](docs/agents/data.md), [docs/agents/themes-and-languages.md](docs/agents/themes-and-languages.md)
- The service worker, updates, rescue releases: [docs/agents/service-worker.md](docs/agents/service-worker.md)
