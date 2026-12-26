# HTTPS and a host name

Part of the [deployment guides](README.md).

**Needed for a phone.** Browsers give a page over plain `http` (anywhere but
`localhost`) no service worker and no encryption functions. So without HTTPS:
no offline use, no backups, and no proper installation. The app says so at first
start and on the backup page, but otherwise looks as if it works.

The address must be **final** before you install: the entries stay with it.

## Pick a name that says nothing

Choose it, or a certificate that hides it, **before you install**. A certificate
from a public authority puts its host name in public logs (Certificate
Transparency) for good, where anyone can search them. The DNS of any network the
phone is on also sees the name it looks up, away from home too.

So pick a name that says nothing about the app (`notes.example.com`, never one
with `cycle`, `period` or the app's name in it), or use a **wildcard
certificate** (`*.example.com`), which keeps the name out of the public logs.
DNS still sees the name.

## Set `ORIGIN`

```
ORIGIN=https://notes.example.home
```

Then `docker compose up -d`. Its host name is the only name the app answers to,
besides `localhost` and IP addresses; any other gets a `403`.

## Make the name resolve

The phone must be able to find the name. In your router or home DNS server, add
a record pointing it to the home address of the machine that runs the proxy (for
a domain you own, a public DNS record with that address also works, unless your
router blocks private addresses in answers). Check from the phone, on your home
Wi-Fi: `https://notes.example.home/healthz` shows `ok` once the proxy is set up.

## Two ways to a certificate

**A real certificate,** for a name under a domain you own. A reverse proxy can
get one from a public authority with a DNS challenge, so nothing has to be open
to the internet. Phones trust it with no further steps.

**A private authority,** your own certificate authority, for a name such as
`notes.example.home`. Every phone must **also be told to trust its root
certificate**. On an iPhone: send the root certificate to the phone and open it,
install the profile in Settings, then switch it on under
**Settings → General → About → Certificate Trust Settings**. Keep the
authority's private key safe: whoever has it can impersonate sites to that
phone.

## Rules for any proxy

- **Pass the original `Host` on.** Caddy does by itself; nginx needs
  `proxy_set_header Host $host;`.
- **Pass `Authorization`, `If-Match`, `If-None-Match` and `ETag` through,** and
  don't cache. Backups need them.
- **Allow uploads of 10 MB.** nginx stops at 1 MB unless you set
  `client_max_body_size 10m;`.
- **Give it its own host name or port,** not a sub-path.
- **Keep the name inside your home network or VPN.** The app has no login. A
  sign-in page in front of it gets in the way of updates and backups.
- **Close the direct port.** With the proxy on the same Docker network, drop
  `ports:` from the compose file. With the proxy on the host, publish
  `"127.0.0.1:8187:3000"`.

## Examples

Example names only. Caddy with its own private authority, in the same
`docker-compose.yml` as the app, which puts both on one network. Add under
`services:`

```yaml
  caddy:
    image: caddy:2-alpine
    ports:
      - "443:443"
    volumes:
      - ./Caddyfile:/etc/caddy/Caddyfile:ro
      - caddy-data:/data
    restart: unless-stopped
```

and under `volumes:` the line `caddy-data:`. **Keep that volume:** it holds the
authority. If it is lost, Caddy makes a new one and the phone stops trusting the
site until you install the new root certificate. Then, in a file named
`Caddyfile` next to it:

```
notes.example.home {
  tls internal
  reverse_proxy ovary-action:3000
}
```

Its root certificate is `pki/authorities/local/root.crt` in Caddy's data folder;
copy it out with
`docker compose cp caddy:/data/caddy/pki/authorities/local/root.crt .`. For a public name with a real
certificate, leave out `tls internal` and set up the challenge as Caddy's
documentation describes.

nginx, on the same machine as the app:

```nginx
server {
  listen 443 ssl;
  server_name notes.example.com;
  ssl_certificate     /etc/ssl/notes.example.com.crt;
  ssl_certificate_key /etc/ssl/notes.example.com.key;

  location / {
    proxy_pass http://127.0.0.1:8187;
    proxy_set_header Host $host;
    client_max_body_size 10m;
  }
}
```

## Next

- [phone.md](phone.md): installing it on a phone
- [troubleshooting.md](troubleshooting.md): when something doesn't work
- Back to the overview: [README.md](README.md)
