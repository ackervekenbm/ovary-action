// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

// What to tell her when reading or restoring a backup fails.
import { NewerDataError } from '../data/migrate.ts'
import { m } from '../i18n/index.svelte.ts'
import { CodeNotStoredError, FutureDatesError, NotFoundError, ServerError, UnreachableError } from './client.ts'
import { DamagedError, WrongCodeError } from './crypto.ts'

export const restoreMessage = (e: unknown): string =>
  e instanceof NotFoundError
    ? m.restore.notFound
    : e instanceof UnreachableError
      ? m.backup.result.unreachable
      : e instanceof ServerError
        ? m.restore.server
        : e instanceof WrongCodeError
          ? m.restore.wrongCode
          : e instanceof DamagedError
            ? m.restore.damaged
            : e instanceof NewerDataError
              ? m.restore.newer
              : e instanceof FutureDatesError
                ? m.restore.future
                : e instanceof CodeNotStoredError
                  ? m.restore.codeNotStored
                  : m.restore.failed
