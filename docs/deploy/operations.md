# Operations

Part of the [deployment guides](README.md).

## Settings

In Docker, put them in `.env` next to the compose file and run
`docker compose up -d`; for bare Node, in `/etc/ovary-action.env`. Write values
without quotes.

| Variable | Default | What it does |
|---|---|---|
| `ORIGIN` | `http://localhost:8187` in the compose file, none otherwise | The address you open the app at. Its host name is accepted, besides `localhost` and IP addresses |
| `DATA_DIR` | `./data` (`/app/data` in the image) | Folder for the backups |
| `BODY_SIZE_LIMIT` | `10M` in the image and `npm start`, `512K` otherwise | Largest upload |
| `PORT` | `3000` | Port the app listens on (fixed in Docker; map the host side instead) |
| `HOST` | `0.0.0.0` | Address the app listens on |

There is no time zone setting: "today" comes from the phone.

## What `DATA_DIR` holds

Only backups, all encrypted by the phone:

```
vaults/<hash of an access token>/<counter>-<time>.json
```

One folder is one **backup set**: all versions saved with one recovery code.
Each file is one version, about 90 KB for a short history. A set keeps the
newest 10, one for each of the last 30 days and one for each of the last 24
months that have one, so it stays at a few megabytes. The entries themselves are
on the phone, not here.

## Health

`GET /healthz` → `200 ok`, or `503` when the data folder can't be written. The
image's health check asks every 30 s.

## Backing up the data folder

The server copy is a backup of the phone; back it up too. Stop the app, copy,
start. With compose, from the folder with the compose file:

```bash
docker compose stop
docker compose cp ovary-action:/app/data ./ovary-action-backup
docker compose start
```

Use a folder name that does not exist yet. On OMV, a scheduled *Backup* job does
this. For bare Node, stop the service and copy `/var/lib/ovary-action`.

### Restoring

This replaces the server's backups with your copy. **Never delete the only copy:**
each way below first keeps the folder as it is now. Older copies also bring back
sets you removed or set aside since.

Docker Compose with the named volume takes two steps. First copy what the server
holds now and look at the copy. Use a folder name that does not exist yet: in an
existing folder, the copy lands one level deeper.

```bash
docker compose stop
docker compose cp ovary-action:/app/data ./ovary-action-before-restore &&
  ls ./ovary-action-before-restore/vaults
```

Go on only if the list shows your backup sets. If the copy failed or the list is
not what you expect, run `docker compose start` and nothing has changed.

The second step **deletes the server's volume** and fills a new one from your
copy:

```bash
docker compose down -v
docker compose create
docker compose cp ./ovary-action-backup/. ovary-action:/app/data
docker compose start
```

With the Caddy service from [https.md](https.md#examples) in the same file,
`down -v` would delete its authority too. The first step is the same; in the
second, replace `docker compose down -v` with these two lines:

```bash
docker compose rm -sf ovary-action
docker volume rm ovary-action_ovary-action-data
```

OpenMediaVault, or any bind-mounted folder: **Down** the stack, rename
`ovary-action-data` to `ovary-action-data-before-restore`, put your copy in its
place under the old name, then **Up**. The container takes over ownership.

Bare Node:

```bash
sudo systemctl stop ovary-action
sudo mv /var/lib/ovary-action /var/lib/ovary-action-before-restore
sudo cp -a ./ovary-action-backup /var/lib/ovary-action
sudo chown -R ovary-action:ovary-action /var/lib/ovary-action
sudo systemctl start ovary-action
```

After restoring an older copy, the phone may say there is a newer backup from
another phone, because what the server holds is not what it last saved. Choose
**Keep what is on this phone**.

Deleted entries can live on in your own copies of this folder until those
expire.

## The 10 backup places

The server holds at most **10 backup sets**. A set is created by a new phone
with a new code, or by **Make a new code** (which removes the old set once the
new code has been typed back). Sets stay behind when a phone is lost, an app is
removed, or a new code is never typed back.

**How it shows** when all 10 are taken: a phone that already has a set carries
on. A new phone, or a new code, gets **"The backup failed. Your entries are
still on this phone."**, on the backup page and on the calendar, and the server
log says `backup: all 10 backup places are taken`.

**Freeing one.** The server can't tell whose set is whose. Go by when each was
last written: a set in use is written on every day its app is opened at home.

```bash
docker compose exec ovary-action ls -lt /app/data/vaults
```

Open the app on the phone you use and tap **Back up now**: its set moves to the
top. Then move a stale one out of the way (the name is the long one from the
list), which frees the place and can be undone by moving it back:

```bash
docker compose exec -u node ovary-action sh -c 'mkdir -p /app/data/set-aside && mv /app/data/vaults/<name> /app/data/set-aside/'
```

**Delete everything** and a new code on a phone can't remove a set that was set
aside: delete it yourself. An older copy of the data folder brings removed sets
back.

Delete it for good once you are sure nobody needs it. A set whose code is lost
can't be opened by anyone.

## Updating

**Pin a version** instead of `latest`: every image from `main` is also tagged
with its 7-character commit, `ghcr.io/ackervekenbm/ovary-action:<sha7>` (pick
one from the repo's *Packages* page). And leave the app **out of automatic or
nightly updates**: a new version replaces the app that reads your data, so
update when you choose to.

1. [Read what changed](https://github.com/ackervekenbm/ovary-action/pulls?q=is%3Apr+is%3Amerged), and [back up the data folder](#backing-up-the-data-folder).
2. Put the new tag in `docker-compose.yml`, then
   `docker compose pull && docker compose up -d`.
3. On the phone, open the app at home. It downloads the new version and says
   **A new version is ready**. Tap **Update**. Until then it keeps running the
   old one.
4. **About** shows the commit that is running.

Going back to an older tag is possible, but not safe after a release that
changed how data is stored: the older app refuses newer data. Prefer a newer
release with the fix.

## Logs

- Docker: `docker compose logs -f ovary-action`
- OMV: **Services → Compose → Services** → the container → **Logs**
- Bare Node: `journalctl -u ovary-action -f`

The app logs no addresses, tokens or request contents. Your proxy may log
addresses.
