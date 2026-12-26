# OpenMediaVault (Compose plugin)

Part of the [deployment guides](README.md).

The prebuilt image, run from OMV's web UI. This guide follows the plugin's
documentation; it has not been tried on a real OpenMediaVault.

## What you need

- omv-extras with the **`openmediavault-compose`** plugin, and the plugin's
  *Compose Files* and *Data* shared folders set in **Services → Compose →
  Settings**.
- A 64-bit OMV install.
- A reverse proxy with HTTPS in front ([https.md](https.md)).

## Create the stack

1. **Services → Compose → Files → Create** (`+`).
2. **Name**: `ovary-action`.
3. **File**: paste, with a version tag in place of `latest`
   ([why](operations.md#updating)):

   ```yaml
   services:
     ovary-action:
       image: ghcr.io/ackervekenbm/ovary-action:latest
       ports:
         - "8187:3000"
       environment:
         ORIGIN: ${ORIGIN:-http://localhost:8187}
         BODY_SIZE_LIMIT: 10M
       volumes:
         - CHANGE_TO_COMPOSE_DATA_PATH/ovary-action-data:/app/data
       logging:
         driver: json-file
         options:
           max-size: "10m"
           max-file: "3"
       restart: unless-stopped
   ```

4. **Environment** (the box below **File**):

   ```
   ORIGIN=https://cycle.example.home
   ```

   with your own address, [exactly as you will type it](README.md#pick-the-address-first).
5. **Save**, select the entry, **Up**.

Verify: **Services → Compose → Services** shows the container running and, after
half a minute, healthy.

## What the file does

- **`CHANGE_TO_COMPOSE_DATA_PATH/ovary-action-data`**: the plugin fills in the
  *Data* shared folder's path, so the backups sit in a folder you can copy, and
  **Prune → Volume** can't delete them.
- **Ownership is automatic.** The app runs as uid 1000 and takes over the folder
  at each start. It must be on a Linux filesystem (ext4, btrfs, xfs).

## Automatic updates

If a scheduled job updates your stacks, **leave this one out** and update it by
hand: change the tag, **Pull**, **Up**, then tap **Update** on the phone.

## Backups

A **Services → Compose → Schedule** job with *Backup* enabled stops the
container, copies the data folder and starts it again.

## Next

- [phone.md](phone.md): installing it on a phone
- [operations.md](operations.md): settings, updating and backups
- Back to the overview: [README.md](README.md)
