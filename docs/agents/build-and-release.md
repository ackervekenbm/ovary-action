# Build and release

For scripts, dependencies, tests, CI, the Docker image and deployment.

## Installs

Needs Node 22.17 or newer. Installs are **script-free**: `.npmrc` sets
`ignore-scripts=true`. A dependency that needs an install script cannot be added
without revisiting `.npmrc`. It also skips `prepare` and `pre`/`post` scripts,
so `typecheck` runs `svelte-kit sync` itself.

`idb` and `zod` are the only `dependencies`; everything else is a devDependency,
because adapter-node bundles those into `build/`.

## Scripts

```bash
npm run dev          # Vite dev server on :5187
npm run build        # typecheck, lint and header check, then build:app
npm run build:app    # only the app build, into build/
npm start            # node build (PORT, HOST, ORIGIN, DATA_DIR)
npm test             # unit tests (vitest)
npm run test:e2e     # browser tests, after npm run build
npm run lint:fix     # eslint --fix
npm run icons        # logo and app icons in static/ from scripts/gen-icons.mjs
npm run banner       # docs/banner.png
npm run screenshots  # docs/screenshots/, after npm run build
```

`banner`, `screenshots` and `test:e2e` need browsers from
`npx playwright install`. `screenshots` needs Node 22.18 or newer, or the flag
in its script entry.

The About page shows which build is running, from three variables read by
`npm run build:app`: `COMMIT_SHA`, `BUILD_TIME` (the commit time, strict
ISO 8601) and `GITHUB_REPOSITORY`. An image build passes them as build arguments.

The logo is drawn once, in `scripts/gen-icons.mjs`; change it there and commit
what `npm run icons` writes.

adapter-node refuses request bodies over 512 kB, which a long history outgrows,
so `npm start` and the image set `BODY_SIZE_LIMIT=10M`. Any other way of
starting the app has to set it too. The server itself refuses a backup over
8 MiB.

## Unit tests

Tests sit next to the code they test (`foo.ts` -> `foo.test.ts`; in
`src/routes/`, without the `+`) and run in node. IndexedDB is `fake-indexeddb`
and the network is faked.

## Browser tests

`e2e/` runs the built app in **WebKit** (an iPhone profile, the nearest thing to
iOS Safari that runs here) and Chromium. Each test gets its own server behind a
small proxy that can drop, hang or swap versions, and fails on any console error
or warning (that is where a broken content policy shows) and on any request to
another origin. `e2e/releases.ts` first builds the extra releases the update
tests switch to, into `.e2e/`.

```bash
npm run build
npx playwright install chromium webkit
npm run test:e2e
npx playwright test --project=chromium e2e/log.spec.ts   # one file, one browser
```

WebKit needs system libraries. Where they are missing, run both browsers in the
official container, from the repo root, after `npm ci`. Its tag must match the
`@playwright/test` version in `package-lock.json`:

```bash
docker run --rm --ipc=host --user "$(id -u):$(id -g)" -e HOME=/tmp \
  -v "$PWD":/work -w /work mcr.microsoft.com/playwright:v1.66.1-noble \
  sh -c 'npm run build && npm run test:e2e'
```

WebKit in Playwright is not iOS Safari: installing, the share sheet, file
pickers and storage over weeks still need a real iPhone.

## CI and Docker

- `.github/workflows/ci.yml` — job `check`: `npm ci`, `npm run build`,
  `npm test`, then the browser tests, on every PR and on `main`.
- `.github/workflows/docker-build.yml` — job `smoke` on every PR: builds the
  image and boots it with no settings (health, page and security headers,
  immutable assets, unknown host refused), checks that the app runs as `node`
  (uid 1000), takes over a root-owned volume, runs as `--user 1000:1000`, and
  keeps a backup across a replaced container. On `main`, native amd64 + arm64
  builds are merged into `ghcr.io/ackervekenbm/ovary-action:latest` and
  `:<sha7>`. A file the image is built from must be in the workflow's `paths`.
- `check` and `smoke` are the required checks. Actions are pinned by SHA.
- The image: a two-stage `Dockerfile`, data in `/app/data`, port `3000`,
  `HEALTHCHECK` on `/healthz`. `docker-entrypoint.sh` (installed as
  `ovary-action-entrypoint`) hands the data folder to `node` and drops root with
  `su-exec`. Keep `.dockerignore` excluding `data/`.
- A new setting goes in `docker-compose.yml`, `.env.example`,
  `docs/deploy/openmediavault.md` and `docs/deploy/operations.md` too.
- Deployment docs: one guide per route in `docs/deploy/` (`README.md` picks the
  route and states the contract they share).

## Dependabot

- Every `updates:` entry in `.github/dependabot.yml` assigns its PRs to
  `ackervekenbm` (`assignees`). Keep it on any entry you add.
- It watches npm (grouped), GitHub Actions and the digest-pinned
  `node:22-alpine` base image (Node majors are ignored there).
- `typescript` majors are ignored until typescript-eslint supports TypeScript 7.
- A new `@playwright/test` version also changes the container tag above.
