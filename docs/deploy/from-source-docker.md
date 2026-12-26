# Docker, built from a checkout

Part of the [deployment guides](README.md).

Build the image yourself, e.g. to run a version with your own changes.

## What you need

- Docker with the Compose v2 plugin, and `git`.
- A 64-bit host.

## Run it

```bash
git clone https://github.com/ackervekenbm/ovary-action.git
cd ovary-action
cp .env.example .env     # then set ORIGIN in .env
docker build -t ghcr.io/ackervekenbm/ovary-action:latest \
  --build-arg COMMIT_SHA=$(git rev-parse HEAD) \
  --build-arg BUILD_TIME=$(git log -1 --format=%cI) .
docker compose up -d
curl http://localhost:8187/healthz     # ok
```

Tagging the build with the image name in the compose file makes
`docker compose up` run your build instead of pulling. Don't run
`docker compose pull` afterwards: it would replace your build with the published
one. The build arguments fill in the **About** page.

## Updating

```bash
git pull
docker build -t ghcr.io/ackervekenbm/ovary-action:latest \
  --build-arg COMMIT_SHA=$(git rev-parse HEAD) \
  --build-arg BUILD_TIME=$(git log -1 --format=%cI) .
docker compose up -d
```

Then tap **Update** on the phone ([operations.md](operations.md#updating)).

## Next

- [https.md](https.md): a host name and HTTPS
- [operations.md](operations.md): settings and backups
- Back to the overview: [README.md](README.md)
