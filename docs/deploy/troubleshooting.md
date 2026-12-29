# Troubleshooting

Part of the [deployment guides](README.md). Where to find the logs:
[operations.md](operations.md#logs).

## Opening

| Symptom | Fix |
|---|---|
| `Unknown host name. Set ORIGIN to the address you open Ovary Action with.` (HTTP 403) | The host name you typed is not the one in `ORIGIN`. Fix `ORIGIN` and run `docker compose up -d`. Behind a proxy, check that it [passes `Host`](https.md#rules-for-any-proxy) |
| The app does not open away from home | It needs [HTTPS](https.md) with a certificate the phone trusts, and one opening at home after installing or clearing data. With a private authority, check the root certificate is switched on |
| A certificate warning | The phone doesn't trust your authority yet: [https.md](https.md#two-ways-to-a-certificate) |
| The app is empty at a new address | Entries stay with the address. Set `ORIGIN` back to the old one and [move from there](phone.md#moving-to-a-new-phone-or-address); if that is gone, restore with your recovery code |
| "Your entries can't be opened right now" on every opening | **Don't delete the app**: the entries are still on the phone. Update the app if an update is offered. Or restore a backup on that same screen; what can't be read is set aside until the next restore |
| A blank screen | Open it, wait at least 5 seconds, close it, twice, with the server reachable. **Don't delete the app**: that deletes the entries. See [a broken release](../agents/service-worker.md#a-broken-release) |

## Backups

| What you see or find in a log | Cause and fix |
|---|---|
| "Your home server can't be reached" | You are away, the server is stopped, or the phone doesn't trust the certificate. It tries again at the next opening |
| "The backup failed" on the calendar | The server was reached and did not accept the backup. It goes once a backup works; for a full disk or a data folder it can't write to, the server log says why |
| "The backup failed" on every try, and the address starts with `http://` | No encryption functions without [HTTPS](https.md); the app says so on the backup page. The recovery code alone does not mean there is a backup |
| **401** | The request arrived without its access token: a proxy strips `Authorization`, or has a sign-in of its own |
| **404** on restore: "No backup was found for this code" | A typing mistake in the code, another server, or the set was deleted. A 404 on the daily backup is normal for a new set |
| **412**, or "There is a newer backup from another phone" | Another phone saved, or the server's folder was restored from a copy. Choose which to keep. If it keeps coming back, a proxy drops `If-Match` or `If-None-Match` |
| **413** | The upload is too large: allow 10 MB in the proxy (`client_max_body_size 10m;`) and set `BODY_SIZE_LIMIT=10M` when you start `node build` yourself |
| **507**, `backup: all 10 backup places are taken` | [Free one](operations.md#the-10-backup-places) |
| **507** with `backup request failed: ENOSPC` or `EDQUOT` | The disk or quota is full |
| `backup request failed: EACCES` or `EROFS` | The data folder can't be written; see below |

## The app is not updating

1. **About** shows which commit runs; compare it with the image you run. A
   pinned tag stays until you change it.
2. Open the app at home, leave it a moment, and look for **A new version is
   ready**. It appears once the whole version is downloaded. **Later** hides it
   until the next opening.
3. A version that failed to start twice is not offered again. Publish or pull a
   newer one.
4. A proxy that caches must not cache `/`, `/service-worker.js` or `/api/`.

## Starting

| Symptom | Fix |
|---|---|
| `/healthz` says `data folder not writable` | The folder can't be handed to uid 1000: it is on NTFS/exFAT/FAT or a read-only mount. Move it to a Linux filesystem |
| The app stops with `Invalid ORIGIN` | It must start with `http://` or `https://` |
| **Pull** is denied | The package is private on GitHub. Its owner can make it public (Packages → ovary-action → Package settings) |
