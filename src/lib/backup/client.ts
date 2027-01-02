// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

// Backup, restore and the code, for the screens. The code stays on the phone; requests carry only the token.
//
// In `meta`: backupCode, nextBackupCode (a code change not finished yet), backupState (State below),
// oldTokens (sets of earlier codes, still kept), deleteTokens (sets to remove from the server) and
// deletePending (everything was deleted and some of those are still there).
import { addDays, daysBetween, today } from '../cycle/dates.ts'
import type { Doc } from '../cycle/types.ts'
import { datesAfter, load, meta, replaceDoc, undoReplace, wipe } from '../data/db.ts'
import { formatCode, newCode, parseCode } from './code.ts'
import { DamagedError, keysFrom, open, seal, WrongCodeError } from './crypto.ts'

export type BackupResult = 'done' | 'notNeeded' | 'unreachable' | 'conflict' | 'failed'
export type Version = { id: string; time: number; size: number }
export type Found = { doc: Doc; apply: () => Promise<void> }

interface State {
  since: string // when this code came to the phone
  checked?: string // the last day a backup was read back and decrypted
  etag?: string // the newest version this phone knows
  sent?: string // hash of the last upload, to know it again if the answer was lost
  conflict?: boolean
  failed?: boolean // the last try reached the server and did not work
  confirmed?: boolean // this code has been typed back
}

// `replaced`: by a new code, so it goes once that one is typed back. Others stay until everything is deleted.
type OldSet = { token: string; replaced?: true }

export class UnreachableError extends Error {
  override name = 'UnreachableError'
  constructor() {
    super('the server cannot be reached')
  }
}
export class NotFoundError extends Error {
  override name = 'NotFoundError'
  constructor() {
    super('no backup was found')
  }
}
export class FutureDatesError extends Error {
  override name = 'FutureDatesError'
  constructor() {
    super('the backup has dates after today')
  }
}
export class CodeNotStoredError extends Error {
  override name = 'CodeNotStoredError'
  constructor() {
    super('the data was restored, but its code could not be stored')
  }
}
export class ServerError extends Error {
  override name = 'ServerError'
  constructor(status: number) {
    super(`the server answered ${status}`)
  }
}

// One at a time, across tabs where the browser can (Safari 15.4).
let tail: Promise<unknown> = Promise.resolve()
function locked<T>(job: () => Promise<T>): Promise<T> {
  if (globalThis.navigator?.locks) return navigator.locks.request('ovary-action backup', job) as Promise<T>
  const result = tail.then(job)
  tail = result.catch(() => {})
  return result
}

// Never throws into the app.
const quietly = (job: () => Promise<BackupResult>): Promise<BackupResult> =>
  locked(job).catch((e: unknown) => (e instanceof UnreachableError ? 'unreachable' : 'failed'))

// The whole answer, within 5 seconds.
async function api(token: string, query = '', init: RequestInit = {}) {
  let response: Response
  let text: string
  try {
    response = await fetch(`/api/backup${query}`, {
      ...init,
      headers: {
        authorization: `Bearer ${token}`,
        // Also on DELETE: without it SvelteKit compares the Origin, which a proxy can change.
        ...(init.method && { 'content-type': 'application/json' }),
        ...init.headers,
      },
      cache: 'no-store',
      signal: AbortSignal.timeout(5000),
    })
    text = await response.text()
  } catch {
    throw new UnreachableError()
  }
  // A proxy in front of a stopped app.
  if ([502, 503, 504].includes(response.status)) throw new UnreachableError()
  return {
    status: response.status,
    text,
    // A compressing proxy may mark the ETag, so only the id is taken from it.
    id: /\d{10}-\d{13}/.exec(response.headers.get('etag') ?? '')?.[0],
  }
}

const sha = async (text: string) =>
  new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))).join()

const holds = async (base: CryptoKey, text: string, doc: Doc) =>
  open(base, text).then(
    (stored) => JSON.stringify(stored) === JSON.stringify(doc),
    () => false,
  )

const getCode = () => meta.get<string>('backupCode')
const getState = async () => (await meta.get<State>('backupState')) ?? { since: today() }
const patch = async (change: Partial<State>) => meta.setAll({ backupState: { ...(await getState()), ...change } })
const pending = async () => (await meta.get<string[]>('deleteTokens')) ?? []
const oldSets = async () => (await meta.get<OldSet[]>('oldTokens')) ?? []
const orNone = <T>(list: T[]) => (list.length ? list : undefined)
const tokenOf = async (code: string) => (await keysFrom(code)).token
const checked = (etag: string) => patch({ etag, checked: today(), conflict: false, failed: false })

// Uploads over the version `over`, or as the first one, and reads it back. `sending` sees the file first.
async function send(base: CryptoKey, token: string, doc: Doc, over?: string, sending?: (text: string) => Promise<void>) {
  const text = await seal(base, doc)
  await sending?.(text)
  const condition: Record<string, string> = over ? { 'if-match': `"${over}"` } : { 'if-none-match': '*' }
  const put = await api(token, '', { method: 'PUT', headers: condition, body: text })
  if (put.status === 412) return 'conflict'
  if (put.status !== 201) return 'failed'
  const { id } = JSON.parse(put.text) as { id: string }
  const back = await api(token, `?version=${id}`)
  if (back.status !== 200 || !(await holds(base, back.text, doc))) return 'failed'
  return { id }
}

async function upload(base: CryptoKey, token: string, doc: Doc, over?: string) {
  const result = await send(base, token, doc, over, async (text) => patch({ sent: await sha(text) }))
  if (result === 'conflict') await patch({ conflict: true })
  if (typeof result === 'string') return result
  await checked(result.id)
  return 'done'
}

// `now`: asked for, so once a day does not apply. `overwrite`: the user chose this phone over a newer version.
async function save(code: string, { now = false, overwrite = false } = {}): Promise<BackupResult> {
  const state = await getState()
  // Dates from while the phone's clock ran ahead say nothing: counting starts again today. Tomorrow can be right,
  // after a flight west, and a clock from before this build is the one that is wrong.
  const latest = [state.checked ?? '', state.since].sort()[1]!
  if (latest > addDays(today(), 1) && today() >= __BUILD_TIME__.slice(0, 10))
    await patch({ checked: undefined, since: today() })
  if (!now && state.checked === today()) return 'notNeeded'
  const doc = await load()
  if (!doc) return 'notNeeded'
  const { base, token } = await keysFrom(code)
  const newest = await api(token)
  if (newest.status === 404) return upload(base, token, doc)
  if (newest.status !== 200 || !newest.id) throw new ServerError(newest.status)
  const ours = newest.id === state.etag || (await sha(newest.text)) === state.sent
  if (!overwrite && !ours && !(await holds(base, newest.text, doc))) {
    await patch({ conflict: true })
    return 'conflict'
  }
  // Known from now on, whatever happens to the upload, which replaces `sent`.
  await patch({ etag: newest.id })
  // Also when nothing changed: the dates of the versions must not show which days something was logged.
  return upload(base, token, doc, newest.id)
}

const withCode = async (job: (code: string) => Promise<BackupResult>) => {
  const code = await getCode()
  return code ? job(code) : 'notNeeded'
}

// A refusal is kept for the calendar's notice; a server out of reach is normal away from home.
async function saving(options: Parameters<typeof save>[1]): Promise<BackupResult> {
  const result = await quietly(() => withCode((c) => save(c, options)))
  if (result === 'failed') await locked(() => patch({ failed: true })).catch(() => {})
  return result
}

// On opening, never from a save; `now` for the button.
export const backupNow = (now = false): Promise<BackupResult> => saving({ now })

export const keepPhone = (): Promise<BackupResult> => saving({ now: true, overwrite: true })

// The code to show, made on the first call.
export const setUpBackup = (): Promise<string> =>
  locked(async () => {
    const existing = await getCode()
    if (existing) return existing
    const code = newCode()
    await meta.setAll({ backupCode: code, backupState: { since: today() } })
    return code
  })

export async function backupStatus() {
  const code = await getCode()
  const state = code ? await getState() : undefined
  const age = state ? daysBetween(state.checked ?? state.since, today()) : 0
  const doc = await load().catch(() => null) // the app reports that itself
  return {
    code,
    confirmed: !!state?.confirmed,
    checked: state?.checked,
    conflict: !!state?.conflict,
    failed: !!state?.failed,
    overdue: age >= 14 ? age : null,
    // A restore would refuse these, so they should be corrected.
    futureDates: !!doc && datesAfter(doc, today()).length > 0,
  }
}

// The same sealed file, to keep somewhere else.
export async function backupFile(): Promise<string> {
  const [code, doc] = [await getCode(), await load()]
  if (!code || !doc) throw new Error('there is nothing to back up')
  return seal((await keysFrom(code)).base, doc)
}

export async function listBackups(code: string): Promise<Version[]> {
  const answer = await api((await keysFrom(code)).token, '?versions')
  if (answer.status === 404) throw new NotFoundError()
  if (answer.status !== 200) throw new ServerError(answer.status)
  return JSON.parse(answer.text) as Version[]
}

// What goes with a code. nextBackupCode does not: a change that was begun may have made a set.
async function codeEntries() {
  return {
    backupCode: await getCode(),
    backupState: await meta.get<State>('backupState'),
    oldTokens: await meta.get<OldSet[]>('oldTokens'),
    deleteTokens: await meta.get<string[]>('deleteTokens'),
    deletePending: await meta.get('deletePending'),
  }
}

// What a restore with another code (`by`) put aside, for as long as it can be undone.
let displaced: { by?: string; entries: Awaited<ReturnType<typeof codeEntries>> } | undefined

// The entries from before the restore and the code that went with them, at once. A second undo swaps both again.
export const undoRestore = (): Promise<void> =>
  locked(async () => {
    const now = await codeEntries()
    // A code made since then stays: it is the one the user just wrote down.
    if (!displaced || displaced.by !== now.backupCode) return undoReplace()
    const back = { ...displaced.entries }
    // This phone sent a backup there meanwhile, so "delete everything" has to know that set.
    if (now.backupCode && now.backupState?.sent) {
      const token = await tokenOf(now.backupCode)
      back.oldTokens = [...(back.oldTokens ?? []).filter((o) => o.token !== token), { token }]
    }
    await undoReplace(back)
    displaced = { by: back.backupCode, entries: now }
  })

// Nothing changes until `apply`. `adopt` then says which code and state the phone has from now on.
function found(doc: Doc, adopt: () => Promise<void>): Found {
  if (datesAfter(doc, today()).length) throw new FutureDatesError()
  return {
    doc,
    apply: () =>
      locked(async () => {
        await replaceDoc(doc)
        displaced = undefined
        await adopt().catch(() => {
          throw new CodeNotStoredError()
        })
      }),
  }
}

async function adoptCode(code: string, etag?: string) {
  const token = await tokenOf(code)
  const before = await getCode()
  const previous = before && (await tokenOf(before))
  const same = previous === token
  let old = (await oldSets()).filter((o) => o.token !== token)
  // Another code than before: its set may hold the only copy of something, so no confirmation removes it.
  if (!same)
    old = [
      ...old.filter((o) => o.token !== previous).map((o) => ({ token: o.token })),
      ...(previous ? [{ token: previous }] : []),
    ]
  const next = await meta.get<string>('nextBackupCode')
  const waiting = (await pending()).filter((t) => t !== token)
  const adopted = formatCode(parseCode(code)!)
  const entries = await codeEntries()
  await meta.setAll({
    backupCode: adopted,
    nextBackupCode: next && (await tokenOf(next)) !== token ? next : undefined,
    // A new code here was typed by the user. The one already in use may never have been.
    backupState: { since: today(), etag, confirmed: same ? (await getState()).confirmed : true },
    oldTokens: orNone(old),
    deleteTokens: orNone(waiting),
    deletePending: waiting.length ? await meta.get('deletePending') : undefined,
  })
  if (!same) displaced = { by: adopted, entries }
}

export async function restore(code: string, version?: string): Promise<Found> {
  const { base, token } = await keysFrom(code)
  const newest = (await listBackups(code))[0]!.id
  const answer = await api(token, `?version=${encodeURIComponent(version ?? newest)}`)
  if (answer.status === 404) throw new NotFoundError()
  if (answer.status !== 200) throw new ServerError(answer.status)
  const doc = await open(base, answer.text).catch((e: unknown) => {
    // The server knew the token, so the code is right and the file is not.
    throw e instanceof WrongCodeError ? new DamagedError() : e
  })
  // Knowing the newest, the next backup goes on top of it, also after restoring an older one.
  return found(doc, () => adoptCode(code, newest))
}

export async function restoreFile(code: string, text: string): Promise<Found> {
  const doc = await open((await keysFrom(code)).base, text)
  // A saved file may be sealed with an old code, so it never replaces one in use.
  return found(doc, async () => {
    if (!(await getCode())) await adoptCode(code)
  })
}

export const takeBackup = async (): Promise<Found> => {
  const code = await getCode()
  if (!code) throw new NotFoundError()
  return restore(code)
}

async function removeSet(token: string): Promise<BackupResult> {
  const { status } = await api(token, '', { method: 'DELETE' })
  return status === 204 ? 'done' : 'failed'
}

// Removes the sets waiting for it, never the one in use.
async function flush(): Promise<BackupResult> {
  const code = await getCode()
  const current = code && (await tokenOf(code))
  for (const token of await pending()) {
    if (token !== current && (await removeSet(token)) !== 'done') return 'failed'
    const left = (await pending()).filter((t) => t !== token)
    await meta.setAll({ deleteTokens: orNone(left) })
  }
  return 'done'
}

// Call on opening. True if the backups left over from "delete everything" were removed just now.
export const finishDelete = async (): Promise<boolean> => {
  let removed = false
  await quietly(async () => {
    if (!(await pending()).length) return 'notNeeded'
    const result = await flush()
    if (result === 'done' && (await meta.get('deletePending'))) {
      await meta.setAll({ deletePending: undefined })
      removed = true
    }
    return result
  })
  return removed
}

// A new code: first the new set, checked, then the switch. Until then the old code is the code, and a second
// try reuses the same new one. The old set stays until `confirmCode`.
export const changeCode = (): Promise<BackupResult> =>
  quietly(async () => {
    const old = await getCode()
    if (!old) return 'notNeeded'
    // Stops here on a newer version from another phone, which removing the old set would lose.
    const current = await save(old, { now: true })
    if (current !== 'done' && current !== 'notNeeded') return current
    const code = (await meta.get<string>('nextBackupCode')) ?? newCode()
    await meta.setAll({ nextBackupCode: code })
    const doc = await load()
    let etag: string | undefined
    if (doc) {
      const { base, token } = await keysFrom(code)
      const before = await api(token)
      if (before.status !== 404 && before.status !== 200) return 'failed'
      const sent = await send(base, token, doc, before.id)
      if (typeof sent === 'string') return 'failed'
      etag = sent.id
    }
    await meta.setAll({
      backupCode: code,
      nextBackupCode: undefined,
      backupState: { since: today(), etag, checked: etag && today() },
      oldTokens: [...(await oldSets()), { token: await tokenOf(old), replaced: true }],
    })
    return 'done'
  })

// The code was typed back, so the user has it: what it replaced can go. False if that is not the code.
export const confirmCode = (typed: string): Promise<boolean> =>
  locked(async () => {
    const code = await getCode()
    if (!code || String(parseCode(typed)) !== String(parseCode(code))) return false
    const old = await oldSets()
    await meta.setAll({
      backupState: { ...(await getState()), confirmed: true },
      oldTokens: orNone(old.filter((o) => !o.replaced)),
      deleteTokens: orNone([...(await pending()), ...old.filter((o) => o.replaced).map((o) => o.token)]),
    })
    // The code is confirmed whatever happens here; finishDelete tries again.
    await flush().catch(() => {})
    return true
  })

// The entries of meta that forget the code and keep only the tokens needed to remove its backups.
async function forgotten() {
  const codes = [await getCode(), await meta.get<string>('nextBackupCode')].filter((c) => c !== undefined)
  const tokens = await Promise.all(codes.map(tokenOf))
  const all = [...new Set([...(await pending()), ...(await oldSets()).map((o) => o.token), ...tokens])]
  return {
    backupCode: undefined,
    nextBackupCode: undefined,
    backupState: undefined,
    oldTokens: undefined,
    deleteTokens: orNone(all),
  }
}

// Everything on the phone at once, keeping only the tokens, then the backups. `wiped` is called in between.
// 'pending': the locked backups still exist. Throws only if the phone itself cannot be wiped.
export async function deleteEverything(wiped?: () => void): Promise<'done' | 'pending'> {
  const { deleteTokens } = await forgotten()
  await wipe(deleteTokens ? { deleteTokens, deletePending: true } : {})
  wiped?.()
  return locked(async () => {
    // What a backup or code change that was running has written back meanwhile.
    await meta.setAll(await forgotten())
    const result = await flush().catch(() => 'failed')
    if (result !== 'done') return 'pending'
    await meta.setAll({ deletePending: undefined })
    return 'done'
  })
}
