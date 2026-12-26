// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

import { expect, it } from 'vitest'
import { z } from 'zod'
import { docSchema } from '../cycle/types.ts'
import v1 from './doc-v1.json'
import v2 from './doc-v2.json'
import { migrate, VERSION } from './migrate.ts'

// If this fails, the stored shape changed: that needs a migration (docs/agents/data.md), not `vitest -u`.
it('stores the shape that belongs to this version', async () => {
  await expect(JSON.stringify(z.toJSONSchema(docSchema), null, 2) + '\n').toMatchFileSnapshot(
    `./schema-v${VERSION}.json`,
  )
})

// Every field and code of each version, made up. Never edit an older one: phones and backups hold data like it.
// After a migration, compare with the migrated document instead.
it.each([v1, v2])('still opens everything version $version could store', (doc) => {
  expect(migrate(doc)).toEqual(v2)
})
