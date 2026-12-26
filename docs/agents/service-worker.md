# The service worker, updates and rescue releases

`src/service-worker/index.ts`, with `UpdateBar.svelte` and the script in
`app.html`. A mistake here can leave an installed app blank, with the data still
on the phone but out of reach. Change it in a release of its own, and run the
browser tests.

## The rules

1. A version's cache is complete when it holds `/`, and every file on its list
   `/files` (written last). Only complete ones are served or offered.
2. Every `/_app/immutable/` path is answered from any cache, other files from
   the served version's. Files are fetched with `no-cache` and refused if not
   ok, redirected, empty or HTML.
3. Which version is shown is the record `chosen`, never which worker is active.
   It changes on **Update**, by itself at an opening during first start, by rule 5,
   or when its cache is missing or incomplete (`install()`, `started()`).
4. The worker answers `/_app/version.json` with the served version, so
   SvelteKit never reloads by itself.
5. `app.html` reports `stuck` after 5 s on screen without the app. The second in
   a row switches to a complete version not on the `failed` list (none: stay)
   and adds this one to it until its cache goes.
6. The app reports `started` once loaded and rendered (its own "can't open"
   message counts): that resets the count and refills a lost or incomplete
   cache.
7. Old caches go on `started`, only with one window open and no worker
   installing or waiting.
8. **The messages `version`, `use`, `started`, `stuck` and the cache
   `ovary-action-choice` keep their meaning across releases:** pages of one
   release talk to workers of another.

Only what the build made is ever cached; nothing the user typed goes into Cache
Storage, and `/api/` and `/healthz` always go to the server.

## A broken release

Fix it forward: revert or fix on `main`, so a **new** image is published, and
upgrade the server. What happens on the phone depends on how broken it is:

- **The app still starts:** the update bar appears; tap **Update**.
- **The app stays blank:** open it, wait at least 5 seconds, close it; twice.
  Once the new version has downloaded, rule 5 switches to it (it may take one
  more opening to show).
- **Rule 5 can't help** when the app fails only after its first screen, or when
  the worker or the `app.html` script of the broken release is itself broken.
  Then publish a rescue release.

## A rescue release

A normal release, fixed, whose worker takes over without waiting for a tap. At
the end of `install()`:

```ts
// Rescue release only: take over without a tap. Remove in the next release.
await write('stuck', 0)
await write('chosen', OWN)
await self.skipWaiting()
```

The count is reset because a blank page on screen may report `stuck` to the
new worker: without that, one blank opening before it can put the rescue release
on the `failed` list and choose the broken one again.

It skips the copy of the data that **Update** makes, so never combine it with a
migration. Publish it, have the app opened while the server is reachable, closed
and opened again, then take the three lines out in the next release. **Never
delete the app from the phone to fix it:** that deletes the entries. Check the
recovery code and the last backup first if the app opens far enough to show
them.

No automated test builds a rescue release. The three lines have been tried by
hand in Chromium and WebKit, over the `broken` test release with one blank
opening before the rescue arrived. Before publishing one, try it over your
broken release in both browsers: build both and switch a test server between
them as `e2e/release.spec.ts` does.
