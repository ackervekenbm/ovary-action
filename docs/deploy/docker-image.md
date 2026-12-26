# Docker image (prebuilt)

Part of the [deployment guides](README.md).

```
ghcr.io/ackervekenbm/ovary-action
```

## What you need

- Docker Engine with the Compose v2 plugin (`docker compose`).
- A 64-bit `amd64` or `arm64` host.
- A name and HTTPS for the phone ([https.md](https.md)).

## Run it with compose

```bash
mkdir ovary-action && cd ovary-action
curl -O https://raw.githubusercontent.com/ackervekenbm/ovary-action/main/docker-compose.yml
curl -o .env https://raw.githubusercontent.com/ackervekenbm/ovary-action/main/.env.example
```

Open `.env` and set `ORIGIN` to [the address you will use](README.md#pick-the-address-first).
In [`docker-compose.yml`](../../docker-compose.yml), replace `:latest` with a
version tag ([why](operations.md#updating)).

```bash
docker compose up -d
curl http://localhost:8187/healthz     # ok
```

- The backups live in the Docker volume `ovary-action_ovary-action-data` (the
  folder's name comes first); updates and restarts keep it.
- `docker compose ps` shows `healthy` once the built-in health check passes.
- Port `8187` is the host side: change the left-hand number only.
- The container log is capped at 30 MB.
- The app runs as the image's unprivileged `node` user (uid 1000). The container
  starts as root only to hand `/app/data` to that user.

## Without compose

```bash
docker run -d --name ovary-action -p 8187:3000 \
  -e ORIGIN=https://notes.example.home \
  -v ovary-action-data:/app/data --restart unless-stopped \
  ghcr.io/ackervekenbm/ovary-action:latest
```

To update: `docker pull` the new tag, `docker rm -f ovary-action`, and run the
command again. The backups stay in the volume.

## Next

- [https.md](https.md): a host name and HTTPS
- [phone.md](phone.md): installing it on a phone
- [operations.md](operations.md): settings, updating and backups
- Back to the overview: [README.md](README.md)
