# On a phone

Part of the [deployment guides](README.md).

Before this: [HTTPS](https.md) works, and the address is **final**. The entries
stay with the address.

## Install it on an iPhone

1. At home, open the address in **Safari**.
2. Choose your language. The app then shows how to add itself to the home
   screen, and does not go further in the browser.
3. Tap **Share** (if you don't see it, tap **…** first), then
   **Add to Home Screen**.
4. Open Ovary Action **from its new icon**. It asks for your language once more,
   because the home screen app keeps its own data, apart from Safari's.
5. Tap **Start new**, choose a theme and add the past periods you remember.
6. Keep the recovery code **somewhere other than the phone**, such as a password
   manager or on paper, tap **I have it saved** and type it back.

On Android or a computer, the browser's install command does the same; the app
is made for the iPhone first, and Android has not been tried.

## Check this before you enter real data

The app has not been tried on a real iPhone. Spend ten minutes with made-up
entries first:

1. At home, add a made-up past period, then **Settings → Backup → Back up now**.
   It should say the backup was saved and checked.
2. Close the app. Leave home, or switch Wi-Fi and your VPN off. **Open it
   again** and log a day: it should open and save.
3. **Doctor → Save as PDF**: you get a PDF.
4. **Settings → Backup → Save the locked file elsewhere**, and find the file
   again with **Use a saved backup file**.
5. Back at home, **restore a backup**: type your code, **Find backups**,
   **Restore**, then **Undo restore**.

If one of these fails, don't enter real data yet;
[tell me](https://github.com/ackervekenbm/ovary-action/issues). If all work, use
**Settings → Delete everything** while still at home, close the app, open it and
start for real with a new code.

## Moving to a new phone or address

A backup is made once a day, when the app is opened, not when you save. What was
logged since then is only on the old app until you back up again.

1. **On the old one, at home:** **Settings → Backup → Back up now**, and wait for
   **Backup saved and checked**.
2. **A new address:** only now change `ORIGIN`. Afterwards the old address is
   refused and can't back up any more.
3. Install the app on the new phone or at the new address, and choose
   **Restore with a recovery code**.
4. **Compare:** look through the latest days and periods on the new one.
5. Only then delete the old app.

## Good to know

- **Delete everything** wipes the phone first, then removes the backups. If the
  server can't be reached, they are removed the next time you open the app at
  home, so don't remove the app before that.
- **The phone's own backups** (iCloud or a computer) may hold a copy of the
  app's data; we found no Apple documentation that says whether they do. The app
  can't see or remove such a copy, also not with **Delete everything**. If you
  turn on Apple's
  [Advanced Data Protection](https://support.apple.com/en-us/102651), iCloud
  backups are encrypted end to end. To restore, rely on the app's own backups
  only.
- **One phone at a time.** Two phones are not kept in step. If another phone
  saved a newer backup, the app stops and asks which one to keep.
- **A new phone or a new address:** follow
  [Moving](#moving-to-a-new-phone-or-address), in that order.
- **An old phone can bring a deleted backup back.** After **Delete everything**
  or a new code on one phone, an old phone that still has the app saves its set
  again the next time it is opened. Delete the app there.
- **A new code** (Settings → Backup): the old backups are removed **once you
  have typed the new code back**. Until then the old code still opens them.
- **Lost the phone?** Restore on another one with the code.
- **Lost the code, still have the phone?** **Settings → Backup → Show the code**.
- **Lost both?** The data is gone. Nobody can open the backups, and they sit on
  the server until someone [removes them](operations.md#the-10-backup-places).
- **Deleting the app from the home screen deletes its entries.** Check the last
  backup and your code first.
