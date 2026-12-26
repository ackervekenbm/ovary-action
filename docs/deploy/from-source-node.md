# Bare Node (from a checkout)

Part of the [deployment guides](README.md).

Run the built app directly under Node, with systemd keeping it alive.

## What you need

- **Node 22.17 or newer** and `git`. Check with `node -v`.
- No compiler: the repo's `.npmrc` turns install scripts off.

## Install as a service

The checkout lives in `/opt/ovary-action`, the backups in
`/var/lib/ovary-action`, and a system user `ovary-action` owns both.

**1. Create the service user:**

```bash
sudo useradd --system --user-group --create-home --home-dir /var/cache/ovary-action \
  --shell /usr/sbin/nologin ovary-action
sudo install -d -o ovary-action -g ovary-action /opt/ovary-action
```

**2. Clone and build as that user:**

```bash
sudo -u ovary-action -H git clone https://github.com/ackervekenbm/ovary-action.git /opt/ovary-action
sudo -u ovary-action -H bash -c 'cd /opt/ovary-action && npm ci && npm run build'
```

**3. Write the settings,** then open the file and set `ORIGIN` to
[the address you will use](README.md#pick-the-address-first):

```bash
sudo install -m 600 /opt/ovary-action/.env.example /etc/ovary-action.env
sudo nano /etc/ovary-action.env
```

**4. Write the unit:**

```bash
sudo tee /etc/systemd/system/ovary-action.service >/dev/null <<'UNIT'
[Unit]
Description=Ovary Action (cycle tracker)
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
User=ovary-action
Group=ovary-action
WorkingDirectory=/opt/ovary-action
EnvironmentFile=/etc/ovary-action.env
Environment=NODE_ENV=production
Environment=PORT=8187
Environment=DATA_DIR=/var/lib/ovary-action
Environment=BODY_SIZE_LIMIT=10M
# Only the reverse proxy on this machine reaches it.
Environment=HOST=127.0.0.1
# Creates /var/lib/ovary-action for User=, readable by it only.
StateDirectory=ovary-action
StateDirectoryMode=0700
ExecStart=/usr/bin/node build
Restart=on-failure
NoNewPrivileges=true
ProtectSystem=strict
ProtectHome=true
PrivateTmp=true

[Install]
WantedBy=multi-user.target
UNIT
sudo systemctl daemon-reload
sudo systemctl enable --now ovary-action
```

Check: `curl http://127.0.0.1:8187/healthz` → `ok`, then set up
[HTTPS](https.md). With the proxy on another machine, drop the `HOST=` line.

## Updating

```bash
sudo -u ovary-action -H bash -c 'cd /opt/ovary-action && git pull && npm ci && npm run build'
sudo systemctl restart ovary-action
```

Then tap **Update** on the phone. `journalctl -u ovary-action -f` shows the log.

## Next

- [https.md](https.md): a host name and HTTPS
- [operations.md](operations.md): settings and backups
- Back to the overview: [README.md](README.md)
