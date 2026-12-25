// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

/** Which build is running, for the About page. */
export function buildInfo(sha: string, time: string, repo: string) {
  const built = new Date(time)
  // The server knows nothing about where the reader is, so the zone is named.
  const format = {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'UTC',
    timeZoneName: 'short',
  } as const
  return {
    sha, // 'dev' for a local build
    time: isNaN(+built) ? '' : new Intl.DateTimeFormat('en-GB', format).format(built),
    repo, // GitHub owner/name
  }
}
