// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

// Brings a stored or restored document up to this version's shape.
import { docSchema, type Doc } from '../cycle/types.ts'

export const VERSION = 1

// migrations[n] turns a version n document into version n + 1. There is none yet.
export const migrations: Record<number, (doc: unknown) => unknown> = {}

export class NewerDataError extends Error {
  override name = 'NewerDataError'
  constructor() {
    super('the data was written by a newer version of the app')
  }
}

export function versionOf(raw: unknown): number {
  const version = (raw as { version?: unknown } | null)?.version
  if (typeof version !== 'number' || !Number.isInteger(version)) throw new Error('not a document of this app')
  if (version > VERSION) throw new NewerDataError()
  return version
}

export function migrate(raw: unknown): Doc {
  let doc = structuredClone(raw)
  for (let v = versionOf(raw); v < VERSION; v++) {
    const step = migrations[v]
    if (!step) throw new Error(`no migration from version ${v}`)
    doc = step(doc)
  }
  return docSchema.parse(doc)
}
