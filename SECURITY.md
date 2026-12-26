# Security policy

## Reporting a vulnerability

Please report security problems privately, not in a public issue:

- Use **Report a vulnerability** on the repository's **Security** tab (GitHub
  private vulnerability reporting).
- If that option isn't available, open an issue that only asks for a private
  contact, without any details of the problem.

**Never send real cycle data, a backup file or a recovery code.** Made-up data
shows a problem just as well.

You'll get an answer within a week. Fixes land on `main` and ship in the next
`ghcr.io/ackervekenbm/ovary-action` image; there are no older release lines to
patch.

## Scope and design notes

Ovary Action is built to run on a home network. Keep that in mind when judging
impact.

### What the server can see

- Each time the app is opened, or you return to it, with the server in reach:
  it looks for an update then.
- The date and time of each backup (one is saved once a day on opening, changed
  or not; also with "Back up now" or a new code).
- Restores, deletions and code changes, as they happen.
- Roughly how much data there is: a backup is padded, so its size moves in steps
  of 64 KiB.
- How many backup sets there are, and when each was last written.
- IP addresses, as far as your reverse proxy logs them. The app itself logs no
  addresses, tokens or request contents.

### What it can't see

What you entered. The phone encrypts a backup (AES-256-GCM, key derived from the
recovery code with HKDF) before sending it. The recovery code never leaves the
phone; requests carry a separate access token derived from it, and the server
keeps only a hash of that token.

### Limits, by design

- **Whoever controls the server can read your data.** The server delivers the
  app, so it could deliver a version that sends your entries elsewhere. Run it
  on a machine you trust.
- **Data on the phone is not encrypted by the app,** and the recovery code is
  kept there too. The phone's own lock protects both.
- **The phone's own backups** (iCloud or a computer) may hold a copy of the
  app's data; we found no Apple documentation that says whether they do. The app
  can't see or remove such a copy. If you turn on Apple's
  [Advanced Data Protection](https://support.apple.com/en-us/102651), iCloud
  backups are encrypted end to end. To restore, rely on the app's own backups
  only.
- **Exported JSON and CSV files are not encrypted.**
- **No login.** Anyone who can reach the server can't read your backups without
  your code, but can create backup sets of their own and use up all 10 places,
  which blocks a new phone or a new code. They can also use up its memory with
  many large uploads at once, or its disk (several gigabytes over time), which
  stops your own backups too. Keep it on a home network or private VPN only;
  never expose it to the internet.
- **An older backup can take the place of a newer one.** Whoever can write the
  server's data folder can delete backups, or put an older one where the newest
  was, without your code. They can't read or change what is inside. Before you
  restore, check the number of entries and the dates the app shows for it: the
  time a backup was saved comes from the server.
- **Known host names only.** It answers to `localhost`, IP addresses and the
  host name in `ORIGIN`, which closes DNS rebinding. A reverse proxy must pass
  the original `Host` on.
- **No outside requests.** The content policy allows the app's own origin only:
  no third-party fonts, scripts or analytics.

Reports about what happens when the app is exposed to the internet are
expected behaviour, not vulnerabilities. Reports about reading or changing a
backup without its code, entries or a code showing up on the server or in a log,
script running from typed or imported text, or the phone contacting anything but
its own server, are very welcome.
