<!-- Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
     SPDX-License-Identifier: AGPL-3.0-or-later -->

<script lang="ts">
  import Import from '#lib/components/Import.svelte'
  import SettingsPage from '#lib/components/SettingsPage.svelte'
  import { m } from '#lib/i18n/index.svelte.ts'
</script>

<SettingsPage title={m.import.title}><Import /></SettingsPage>
