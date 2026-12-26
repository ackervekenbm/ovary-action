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
4. Open Ovary Action **from its new icon**, and go through first start there.
   The home screen app keeps its own data, apart from Safari's.
5. Keep the recovery code **somewhere other than the phone**, such as a password
   manager or on paper, and type it back.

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
**Settings → Delete everything**, close the app, open it and start for real with
a new code.

## Good to know

- **One phone at a time.** Two phones are not kept in step. If another phone
  saved a newer backup, the app stops and asks which one to keep.
- **A new phone:** install it there, choose **Restore with a recovery code**,
  then delete the app from the old phone.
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
