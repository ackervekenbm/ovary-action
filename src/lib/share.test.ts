// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { shareFile } from './share.ts'

const link = { href: '', download: '', click: vi.fn() }
const share = vi.fn<(data: { files: File[] }) => Promise<void>>()
const save = () => shareFile('made-up.csv', 'a,b', 'text/csv')
const sheet = (files: boolean) => vi.stubGlobal('navigator', { canShare: () => files, share })

beforeEach(() => {
  vi.useFakeTimers()
  vi.stubGlobal('document', { createElement: () => link })
  vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:made-up')
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
  link.click.mockClear()
  share.mockReset()
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('shareFile', () => {
  it('hands the file to the share sheet where files can be shared', async () => {
    sheet(true)
    await save()
    const file = share.mock.calls[0]![0].files[0]!
    expect([file.name, file.type, await file.text()]).toEqual(['made-up.csv', 'text/csv', 'a,b'])
    expect(link.click).not.toHaveBeenCalled()
  })

  it('downloads where files cannot be shared, and frees the file later', async () => {
    sheet(false)
    await save()
    expect(share).not.toHaveBeenCalled()
    expect(link).toMatchObject({ href: 'blob:made-up', download: 'made-up.csv' })
    expect(link.click).toHaveBeenCalledOnce()
    expect(URL.revokeObjectURL).not.toHaveBeenCalled()
    vi.advanceTimersByTime(60_000)
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:made-up')
  })

  it('does nothing more when the sheet is closed', async () => {
    sheet(true)
    share.mockRejectedValue(new DOMException('closed', 'AbortError'))
    await save()
    expect(link.click).not.toHaveBeenCalled()
  })

  it('downloads when sharing fails for another reason', async () => {
    sheet(true)
    share.mockRejectedValue(new DOMException('too late', 'NotAllowedError'))
    await save()
    expect(link.click).toHaveBeenCalledOnce()
  })
})
