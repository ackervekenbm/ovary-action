<!-- Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
     SPDX-License-Identifier: AGPL-3.0-or-later -->

<!-- The chance as three bars. Always beside its word, so never announced itself. -->
<script lang="ts">
  import type { DayInfo } from '#lib/cycle/analyse.ts'

  let { chance }: { chance: DayInfo['chance'] } = $props()
  const filled = { higher: 3, possible: 2, lower: 1, unknown: 0 }
</script>

<span aria-hidden="true">
  {#each [0, 1, 2] as i (i)}<i class={{ on: i < filled[chance] }}></i>{/each}
</span>

<style>
  span {
    display: flex;
    flex: none;
    gap: 4px;
  }
  i {
    width: 8px;
    height: 24px;
    border: 2px solid var(--fertileInk);
    border-radius: 3px;
  }
  i.on {
    background: var(--fertileInk);
  }
  @media (forced-colors: active) {
    i.on {
      border-color: CanvasText;
      background: CanvasText;
      forced-color-adjust: none;
    }
  }
</style>
