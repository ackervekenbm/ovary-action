<!-- Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
     SPDX-License-Identifier: AGPL-3.0-or-later -->

<script lang="ts">
  import SettingsPage from '#lib/components/SettingsPage.svelte'
  import { toCsv } from '#lib/data/csv.ts'
  import { app } from '#lib/data/store.svelte.ts'
  import { language, m } from '#lib/i18n/index.svelte.ts'
  import { shareFile } from '#lib/share.ts'

  const name = (kind: string) => `ovary-action-${app.today}.${kind}`
</script>

<SettingsPage title={m.export.title}>
  <p class="wrong">{m.export.warning}</p>
  <div class="stack">
    <button type="button" class="pill" onclick={() => shareFile(name('json'), JSON.stringify(app.doc, null, 2), 'application/json')}>
      {m.export.json}
    </button>
    <button type="button" class="ghost" onclick={() => shareFile(name('csv'), toCsv(app.doc, language() === 'pl' ? ';' : ','), 'text/csv')}>
      {m.export.csv}
    </button>
  </div>
</SettingsPage>
