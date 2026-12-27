<h1 align="center">
  <img src="docs/banner.png" width="860" alt="Ovary Action: a period and cycle tracker that stays on your phone">
</h1>

<p align="center">
  A period and cycle tracker that keeps your entries on your phone.
</p>

<p align="center">
  <a href="https://github.com/ackervekenbm/ovary-action/actions/workflows/ci.yml"><img src="https://github.com/ackervekenbm/ovary-action/actions/workflows/ci.yml/badge.svg?branch=main" alt="CI"></a>
  <a href="https://github.com/ackervekenbm/ovary-action/actions/workflows/docker-build.yml"><img src="https://github.com/ackervekenbm/ovary-action/actions/workflows/docker-build.yml/badge.svg?branch=main" alt="Docker image"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-AGPL--3.0--or--later-blue" alt="License: AGPL-3.0-or-later"></a>
  <a href="https://github.com/ackervekenbm/ovary-action/pkgs/container/ovary-action"><img src="https://img.shields.io/badge/image-ghcr.io-2496ED?logo=docker&logoColor=white" alt="Image on GHCR"></a>
</p>

Cycle trackers tend to come with ads, an account and a company that would love
to know when you're late. Ovary Action has none of the three. It is a web app
you install on your phone: it works offline, keeps your entries there, and
saves locked backups on a small server of your own. Your ovaries do the work;
it just keeps the calendar.

> **Estimates only.** Ovary Action is **not contraception** and **not a medical
> device**. Its predictions are worked out from dates. Its health texts come
> from public sources (the NHS, FIGO and published research) and **nobody
> medical has reviewed them**. If something worries you, see a doctor.

> **This is the first version.** It is tested in Chromium and WebKit, not yet on
> a real iPhone. [Tell me](https://github.com/ackervekenbm/ovary-action/issues)
> what breaks, without any real cycle data.

*Every screenshot shows made-up data.*

## Highlights

- 📅 **Days to your next period,** and a month calendar with logged and expected days. Fertile days are estimated after 3 full cycles.
- ✍️ **Log a day in a few taps:** bleeding, mood, energy, pain and symptoms, notes, unprotected sex. Any past day can be changed.
- 📈 **Insights.** Regular or irregular, with the numbers behind it, and what keeps coming back in your own entries.
- 🩺 **Summary for a doctor** over 3 months, 6 months, a year or your own dates, to save as a PDF.
- 📴 **Works offline,** installed on your home screen.
- 🔐 **Locked backups** on your own server, opened only by your recovery code.
- 🎨 **Six themes,** light and dark, or let them follow the seasons.
- 🌍 **English and Polish.**

<table>
  <tr>
    <td align="center"><img src="docs/screenshots/calendar-light.png" width="205" alt="The calendar on a phone: 16 days to the period, and a month with logged, expected and fertile days"><br><sub>Calendar</sub></td>
    <td align="center"><img src="docs/screenshots/calendar-dark.png" width="205" alt="The same calendar in dark mode"><br><sub>Dark mode</sub></td>
    <td align="center"><img src="docs/screenshots/day.png" width="205" alt="Day details: the chance of pregnancy, typical hormones, libido, exercise and mood"><br><sub>One day</sub></td>
    <td align="center"><img src="docs/screenshots/insights.png" width="205" alt="Insights: the cycle is regular so far, one line per cycle, and patterns from the entries"><br><sub>Insights</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/screenshots/doctor.png" width="205" alt="The summary for a doctor: a table of cycles, symptoms and patterns"><br><sub>Doctor summary</sub></td>
    <td align="center"><img src="docs/screenshots/theme-autumn.png" width="205" alt="The calendar in the Autumn theme, with mushrooms, ferns and rowan berries"><br><sub>Autumn</sub></td>
    <td align="center"><img src="docs/screenshots/theme-winter-dark.png" width="205" alt="The calendar in the Winter theme in dark mode, with mountains and a lit hut"><br><sub>Winter, dark</sub></td>
    <td align="center"><img src="docs/screenshots/calendar-polish.png" width="205" alt="The calendar in Polish, in the Summer theme with lemons"><br><sub>Summer, in Polish</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/screenshots/start.png" width="205" alt="First start: the name of the app in a circle between watercolour flowers, and a choice of English or Polish"><br><sub>First start</sub></td>
    <td align="center"><img src="docs/screenshots/start-theme.png" width="205" alt="First start: six themes as small pictures, with Watercolour chosen, and Follow the seasons"><br><sub>Choose a theme</sub></td>
    <td align="center"><img src="docs/screenshots/start-theme-dark.png" width="205" alt="The same step in dark mode, with Spring chosen and the whole page in its colours"><br><sub>Spring, dark</sub></td>
    <td align="center"><img src="docs/screenshots/start-periods.png" width="205" alt="First start: add past periods, with what two and four of them are enough for"><br><sub>Add past periods</sub></td>
  </tr>
</table>

## Quick start

You need **Docker** on a machine at home, and **HTTPS** in front of it: without
it a phone gets no offline use and no encryption, so no working backups. Pick the
address before you install the app on a phone, because your entries stay with
the address. Give it a name that says nothing about the app, or use a wildcard
certificate: a public certificate lists its name publicly for good, and the DNS
of any network the phone is on sees it.
[HTTPS, set up](docs/deploy/https.md#pick-a-name-that-says-nothing).

```bash
mkdir ovary-action && cd ovary-action
curl -O https://raw.githubusercontent.com/ackervekenbm/ovary-action/main/docker-compose.yml
curl -o .env https://raw.githubusercontent.com/ackervekenbm/ovary-action/main/.env.example
```

Open `.env` and set `ORIGIN` to the address you will type on the phone, for
example `https://notes.example.home`. Then:

```bash
docker compose up -d
```

Point your reverse proxy at port 8187,
[make the name resolve to it](docs/deploy/https.md#make-the-name-resolve), and
on the phone follow
[Installing on a phone](docs/deploy/phone.md), **including the check to do
before you enter real data**. To only look around on the computer it runs on,
leave `.env` as it is and open `http://localhost:8187`.

## Features in detail

<details>
<summary><strong>Calendar and predictions</strong></summary>

- The circle shows the days to your next period and the range it is expected in; then "any day now", then how many days late. Tap a dot under it to see fertile days instead.
- Logged and predicted days differ by shape as well as colour. The **i** button explains the marks. The dots under days your period may also fall on can be turned off in **Settings**. With the phone's Increase Contrast setting, logged days get an outline too.
- On an iPhone the app is meant to follow your Larger Text setting, up to twice the normal size. This has not been tried on a real iPhone yet.
- With no full cycle yet there is no prediction, unless you enter your usual cycle length. Fertile days need 3 full cycles, and are placed to fit the whole range the next period is expected in. Cycles older than 12 months are not used.
- A small ring marks the day ovulation is estimated on, also when your cycles vary. That day's details give the first and last day it can fall on.
- The chance of pregnancy is given as a word, never a number: higher, possible, "lower, not zero" or "can't estimate". **No day is ever called safe.**
- **Pause** predictions for hormonal birth control, pregnancy, after a birth, breastfeeding, a miscarriage, or for no stated reason. With hormonal birth control and no pause, the countdown stays but no fertile days are estimated for any cycle; changing that setting first asks when it started, and keeps it until you answer. In short cycles, the last days before a period say "can't estimate".
- The app asks when dates look wrong (overlapping periods, a long gap). It never throws an entry away by itself.

</details>

<details>
<summary><strong>Your past periods, and taking data out</strong></summary>

- Add past periods by hand, or import a CSV file with a start and an end date on each line. You see everything before it is saved.
- **Export everything** as JSON or CSV. These files are **not encrypted**.
- **Delete everything** wipes the phone, then removes the backups. If the server can't be reached, they are removed the next time you open the app at home, so don't remove the app before that.

</details>

<details>
<summary><strong>Backups and the recovery code</strong></summary>

- At first start you get a recovery code of 25 letters and digits, and type it back while it is out of sight. Keep it somewhere other than the phone.
- Once a day, when you open the app and the server can be reached, it saves a locked copy there and reads it back.
- 30 daily and 24 monthly versions are kept, and the backup page shows when each was made. You can also save the locked file anywhere else.
- A new phone restores with the code. [Back up on the old one first](docs/deploy/phone.md#moving-to-a-new-phone-or-address).
- **Lose both the phone and the code and your data is gone.** Nobody can bring it back.
- One phone at a time: two phones are not kept in step.

</details>

## Themes and languages

**Themes:** Watercolour, Plain, Spring, Summer, Autumn and Winter, each light and
dark as your phone is. **Follow the seasons** changes on 1 March, June,
September and December. A theme changes colours and drawings, never the layout
or what a mark means. You choose one at first start and can change it in Settings.
All the drawings are the project's own.

**Languages:** English and Polish. The app starts in your phone's language and
you can change it in Settings.

## Privacy, in plain words

- Your entries live **on your phone**. They are not encrypted there by the app; the phone's own lock protects them, and the recovery code is kept there too.
- Backups are **locked on the phone** before they leave it. The server can't read them.
- The server can still see **when the app was opened**, **roughly how much data there is**, and IP addresses as far as your proxy logs them.
- No account, ads, analytics or telemetry. The app talks to **your server only**.
- **The limit:** your server sends the app to your phone. Whoever controls that server could send a version that reads your data.
- There is **no login**. Keep it on your home network or a private VPN.

More in [SECURITY.md](SECURITY.md).

## Deployment

Pick a route in [docs/deploy/](docs/deploy/README.md):

| Route | Guide |
|---|---|
| **Prebuilt image** with Docker Compose (start here) | [docker-image.md](docs/deploy/docker-image.md) |
| **OpenMediaVault** with its Compose plugin | [openmediavault.md](docs/deploy/openmediavault.md) |
| **Docker**, built from a checkout | [from-source-docker.md](docs/deploy/from-source-docker.md) |
| **Bare Node** with systemd | [from-source-node.md](docs/deploy/from-source-node.md) |

HTTPS is in [https.md](docs/deploy/https.md), the phone in
[phone.md](docs/deploy/phone.md), updating and backups in
[operations.md](docs/deploy/operations.md), and fixes in
[troubleshooting.md](docs/deploy/troubleshooting.md).

## Development

You need Node 22.17 or newer.

```bash
npm install
npm run dev                 # http://localhost:5187
```

```bash
npm run build               # type-check, lint, app build
npm test                    # unit tests
npx playwright install chromium webkit
npm run test:e2e            # browser tests against the build
```

`npm run icons`, `npm run banner` and `npm run screenshots` redraw the logo and
app icons, the banner above and the screenshots.

<details>
<summary><strong>Project structure</strong></summary>

```
src/
├── routes/            screens, and the backup and health endpoints
├── service-worker/    offline use and updates
└── lib/
    ├── cycle/         predictions and patterns: pure logic
    ├── data/          the document on the phone, import and export
    ├── backup/        recovery code, encryption, the backup client
    ├── server/        backup files on disk
    ├── i18n/          English and Polish
    ├── themes/        one folder per theme
    └── components/    what the screens share
e2e/                   browser tests
scripts/               icons, banner, screenshots, header check
static/                logo, app icons, manifest
docs/                  deployment and agent guides, banner, screenshots
```

Tech stack: SvelteKit 3 · Svelte 5 · TypeScript · IndexedDB (idb) · zod ·
Vitest · Playwright. Conventions are in [AGENTS.md](AGENTS.md) and the files it
links to.

</details>

## Contributing

Issues and pull requests are welcome. Every change starts with an issue and
lands as one pull request with `Fixes #<n>`; `npm run build && npm test` must
pass, and the README and docs change in the same pull request when what they
describe changes. The details are in
[docs/agents/git-workflow.md](docs/agents/git-workflow.md). **Never put real
cycle data, backups or recovery codes in an issue or a pull request.** Security
problems: see [SECURITY.md](SECURITY.md).

## License

Ovary Action is free software under the
[GNU Affero General Public License v3.0 or later](LICENSE). Its lettering,
[Bricolage Grotesque](https://github.com/ateliertriay/bricolage), has the
[SIL Open Font License](src/lib/fonts/OFL.txt).
