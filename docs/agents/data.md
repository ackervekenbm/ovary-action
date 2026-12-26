# Data, migrations and backups

For the schema, anything stored, and `src/lib/backup/`. A mistake here loses
data that exists nowhere else.

## On the phone

One document in IndexedDB (`ovary-action`): periods, days, pauses, settings. Its
shape is `docSchema` in `src/lib/cycle/types.ts`, **strict**: data this version
does not know is refused, never silently dropped.

- Change it only through `edit`, `replaceDoc` or `undoReplace` in
  `#lib/data/db.ts`. Each is one transaction. Screens use `app.save`.
- "Saved" appears only once it is stored; a failure is shown and keeps what was
  typed.
- Nothing calculated goes in: predictions are recomputed from the document and
  today.
- Stored values are codes. Words come from the message files.
- `meta` holds things about the app (the recovery code, backup state, first
  start). It is not part of the document or of a backup.

## `main` is live

People run `:latest` and may update every night, so a merge can be on a phone
the next day, with data that exists nowhere else. Merge only what you would
trust with that.

## A migration

Any change that an older release would refuse needs one: a new field, a new code
in a list, a new language, a changed shape.

1. Raise `VERSION` in `#lib/data/migrate.ts` and the `version` literal in
   `docSchema` and `emptyDoc`.
2. Add `migrations[n]`, turning a version `n` document into `n + 1`. It must
   work on every document version `n` ever wrote.
3. Test it with made-up version `n` documents (`db.test.ts` shows how), and with
   `doc-v1.json`, which holds every field of version 1. Add a
   `doc-v<n + 1>.json` for the new version; never edit an older one.
4. Commit the new `schema-v<n + 1>.json` that the tests write.

`migrate.test.ts` fails when the stored shape changes while `VERSION` stays the
same. Don't update that snapshot to make it pass, unless only the way zod prints
it changed.

The app keeps a copy of the old document (`beforeMigration<n>`) in the same
transaction, and restores of older backups run the same steps.

**A migration gets a release of its own,** never together with other risky
changes (above all the service worker). There is no way back: once a phone has
migrated, an older release refuses its data, so a fault is fixed by going
forward.

## The backup format

`crypto.ts` seals the document; `sample-v1.json` is a file sealed by version 1
that **every later release must still open**. `crypto.test.ts` checks it.

- Never regenerate or edit the sample. If its test fails, the code is wrong.
- After a document migration the test compares with the migrated document; the
  file stays as it is.
- Changing how a file is sealed means a new `v`, with the old one still read.
  The server only accepts formats it knows (`sealedSchema`).
- Changing how the code or the access token is derived would cut phones off
  from their backups.
- The plaintext is padded to 64 KiB steps. Keep that.

## Backup behaviour that is on purpose

- A version is written **once a day on opening, changed or not**, and never from
  a save: otherwise the dates of the versions would show which days have
  entries.
- The upload is read back and decrypted before it counts.
- A newer version from another phone stops the backup until the user chooses.
- An old set goes only after a new code has been typed back.
