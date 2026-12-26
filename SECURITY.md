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

- On which days the app was opened (a backup is saved once a day on opening,
  changed or not), and when "Back up now" or a new code was used.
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
- **Exported JSON and CSV files are not encrypted.**
- **No login.** Anyone who can reach the server can't read your backups without
  your code, but can create backup sets of their own and use up all 10 places,
  which blocks a new phone or a new code. Keep it on a home network or private
  VPN; never expose it to the internet unless a proxy in front of it adds
  authentication.
- **Known host names only.** It answers to `localhost`, IP addresses and the
  host name in `ORIGIN`, which closes DNS rebinding. A reverse proxy must pass
  the original `Host` on.
- **No outside requests.** The content policy allows the app's own origin only:
  no third-party fonts, scripts or analytics.

Reports about exposing the app to the internet without authentication are
expected behaviour, not vulnerabilities. Reports about reading or changing a
backup without its code, entries or a code showing up on the server or in a log,
script running from typed or imported text, or the phone contacting anything but
its own server, are very welcome.
