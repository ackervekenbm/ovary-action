<!-- Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
     SPDX-License-Identifier: AGPL-3.0-or-later -->

<!-- Works offline: everything on it is built into the app. -->
<script lang="ts">
  import SettingsPage from '#lib/components/SettingsPage.svelte'
  import { buildInfo } from '#lib/build.ts'
  import { locale, m } from '#lib/i18n/index.svelte.ts'

  const build = $derived(buildInfo(__BUILD_SHA__, __BUILD_TIME__, __REPO__, locale()))
  const github = $derived(`https://github.com/${build.repo}`)
  const owner = $derived(build.repo.split('/')[0]!)
</script>

{#snippet link(href: string, text: string)}
  <a {href} rel="external noreferrer">{text}</a>
{/snippet}

<SettingsPage title={m.about.title}>
  <dl>
    <div>
      <dt>{m.about.build}</dt>
      <dd>
        {#if build.sha === 'dev'}
          {m.about.development}
        {:else}
          {@render link(`${github}/commit/${build.sha}`, build.sha.slice(0, 7))}{build.time && ` · ${build.time}`}
        {/if}
      </dd>
    </div>
    <div>
      <dt>{m.about.source}</dt>
      <dd>{@render link(github, build.repo)}</dd>
    </div>
    <div>
      <dt>{m.about.feedback}</dt>
      <dd>
        {@render link(`${github}/issues/new?template=bug.yml&version=${build.sha}`, m.about.report)}
        <small>{m.about.reportPublic}</small>
      </dd>
    </div>
    <div>
      <dt>{m.about.madeBy}</dt>
      <dd>{@render link(`https://github.com/${owner}`, owner)}</dd>
    </div>
    <div>
      <dt>{m.about.licence}</dt>
      <dd>{@render link(`${github}/blob/main/LICENSE`, 'AGPL-3.0-or-later')}</dd>
    </div>
  </dl>
  <p><b>{m.about.notMedical}</b></p>
  <p>{m.about.limit}</p>
  <p>{m.about.serverSees}</p>
  <p>{m.delete.serverCopies}</p>
  <p>{m.about.healthSources}</p>
</SettingsPage>

<style>
  /* Two columns; with little room, such as with larger text, the value goes below its name. */
  dl div {
    display: flex;
    flex-wrap: wrap;
    gap: 0 1rem;
    padding-bottom: 0.25rem;
    align-items: baseline;
  }
  dt {
    flex: 0 0 6rem;
  }
  dd {
    flex: 1 1 9rem;
    margin: 0;
    min-width: 0;
    overflow-wrap: anywhere;
  }
  small {
    display: block;
  }
  a {
    display: inline-flex;
    align-items: center;
    min-height: 2.75rem;
  }
</style>
