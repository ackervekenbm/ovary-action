# Documentation

For any change a user or contributor would notice, and for plans, the banner
and screenshots.

## README upkeep (mandatory)

`README.md` is the project's public front page, so it has to match the app.
Before opening a PR, check the README against your change and update it in
the **same PR** when you add, remove or rename a feature, a control, a theme, a
language or a setting; change a command, script, port, environment variable or
image tag; or change what is stored where. Keep its style: a banner, one-line
tagline and badges up top, short emoji highlights, detail in collapsible
`<details>` sections, plain user-facing wording, no internal jargon.
If nothing in the README is affected, strike it through in the PR checklist.
The agent docs (`AGENTS.md`, `docs/agents/`), `docs/deploy/` and `SECURITY.md`
follow the same rule.

New facts go in the topic file they belong to; the root `AGENTS.md` keeps only
what every task needs, and stays under 90 lines.

## How to write about the app

- Say "you" or "the person using it".
- Never call a day safe. Keep "not contraception" and "not a medical device"
  where the README has them.
- Claim only what the code does. Say what has not been tried.

## Banner and screenshots

```bash
npx playwright install chromium   # once
npm run banner                    # docs/banner.png from scripts/banner.html
npm run build                     # the screenshots are of the built app
npm run screenshots               # docs/screenshots/*.png
```

The screenshot script starts the app on an empty, temporary data folder, puts
the made-up document from `src/lib/data/demo.ts` in the browser and fixes the
clock, so the pictures don't change with the date. Look at every picture before
you commit it, and keep the folder small. Re-render the banner when its wording
or the logo changes, and the screenshots when a screen in them changes visibly.

## Working docs stay out of the repo

Plans, specs, design mockups and screenshots are working documents: write them
locally or in the issue/PR, never commit
them. What outlives the work goes into the README, `docs/agents/` or
`docs/deploy/`.

## Public files stay generic

Never mention the maintainer's home network, host names, addresses or other
private repositories. Use example names such as `notes.example.home`, which say
nothing about the app: a reader may copy them, and a certificate or a DNS lookup
shows the name to others.
