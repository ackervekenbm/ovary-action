// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

// A file for the user: the share sheet where files can be shared, a download otherwise.
export async function shareFile(name: string, text: string, type: string): Promise<void> {
  const file = new File([text], name, { type })
  if (navigator.canShare?.({ files: [file] })) {
    try {
      return await navigator.share({ files: [file] })
    } catch (e) {
      // The sheet was closed. Anything else, such as a tap too long ago, falls back to the download.
      if ((e as Error).name === 'AbortError') return
    }
  }
  const link = document.createElement('a')
  link.href = URL.createObjectURL(file)
  link.download = name
  link.click()
  // Safari reads the file after the click returns.
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000)
}
