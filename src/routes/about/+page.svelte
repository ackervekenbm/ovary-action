<!-- Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
     SPDX-License-Identifier: AGPL-3.0-or-later -->

<!-- Works offline: everything on it is built into the app. -->
<script lang="ts">
  import SettingsPage from '#lib/components/SettingsPage.svelte'
  import { buildInfo } from '#lib/build.ts'
  import { locale, m } from '#lib/i18n/index.svelte.ts'

  const build = $derived(buildInfo(__BUILD_SHA__, __BUILD_TIME__, __REPO__, locale()))
</script>

<SettingsPage title={m.about.title}>
  <p>{build.sha === 'dev' ? m.about.development : m.about.version(build.sha.slice(0, 7))}</p>
  {#if build.time}<p>{m.about.built(build.time)}</p>{/if}
  <p>{m.about.licence}</p>
  <p><a href="https://github.com/{build.repo}" rel="external noreferrer">{m.about.source}</a></p>
  <p><b>{m.about.notMedical}</b></p>
  <p>{m.about.limit}</p>
  <p>{m.about.serverSees}</p>
  <p>{m.delete.serverCopies}</p>
  <p>{m.about.healthSources}</p>
</SettingsPage>

<style>
  a {
    display: inline-flex;
    align-items: center;
    min-height: 2.75rem;
  }
</style>
