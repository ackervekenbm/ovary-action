# Deploying Ovary Action

Ovary Action runs as **one Node process**. It serves the app and stores locked
backups in a folder. No database, no accounts, no keys.

## Which route?

New here? Start with the **prebuilt image**.

| Route | Guide | Good for | Needs |
| --- | --- | --- | --- |
| **Prebuilt image** | [docker-image.md](docker-image.md) | Anything with Docker: no build step, easy updates | Docker, 64-bit OS |
| **OpenMediaVault** | [openmediavault.md](openmediavault.md) | The OMV Compose plugin, from the web UI | OMV with the Compose plugin, 64-bit OS |
| **Build from a checkout (Docker)** | [from-source-docker.md](from-source-docker.md) | A version you changed yourself | Docker, git, 64-bit OS |
| **Bare Node** | [from-source-node.md](from-source-node.md) | A box that already runs Node, managed by systemd | Node 22.17+, git |

Whichever route you pick:

- [https.md](https.md): **needed** before a phone can use it.
- [phone.md](phone.md): installing on a phone, and what to check first.
- [operations.md](operations.md): settings, updating, backups, the 10 backup places.
- [troubleshooting.md](troubleshooting.md): symptoms and fixes.

## Pick the address first

`ORIGIN` is **the exact address you type on the phone**, such as
`https://notes.example.home`. **Make it final before you install the app:** the
phone keeps the entries with the address. Under another address the app starts
empty. To move anyway, [back up first](phone.md#moving-to-a-new-phone-or-address),
then change the address.

**Let the name say nothing about the app,** or use a wildcard certificate: a
public certificate lists its name publicly for good, and the DNS of any network
the phone is on sees it. [More](https.md#pick-a-name-that-says-nothing).

## Keep it on your home network

**Ovary Action has no login.** Backups are locked, but anyone who can reach the
server can use up its backup places, its memory and its disk. Run it on your home network or a private
VPN, and never forward a port to it from the internet. Away from home the app
works offline; backups wait until you are back.

## The contract every route shares

| Item | Value |
| --- | --- |
| Port | The app listens on `3000` (`PORT`). In Docker that is fixed; you choose the host side (the examples use `8187`) |
| Address | `ORIGIN`, see above |
| Host names | `localhost`, IP addresses and the host name in `ORIGIN`; anything else gets a `403` |
| Data | `DATA_DIR` (default `./data`, `/app/data` in the image) holds `vaults/`, the locked backups. The only state on the server |
| Upload limit | `BODY_SIZE_LIMIT=10M`. The image and `npm start` set it |
| Health | `GET /healthz` → `200 ok` |
| Prerequisites | Node **22.17+** (the image ships it). The image is for `amd64` and `arm64` |

## Versions and tags

Images are built from `main` and published to
`ghcr.io/ackervekenbm/ovary-action` as `:latest` and `:<sha7>`.
**Run a pinned `:<sha7>`** once you use it for real, and keep it out of
automatic updates: [operations.md](operations.md#updating).
