<!-- Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
     SPDX-License-Identifier: AGPL-3.0-or-later -->

<script module lang="ts">
  const paths = {
    calendar: 'M6 5h12a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V8a3 3 0 0 1 3-3zM3 10h18M8 3v4M16 3v4',
    insights: 'M5 20v-7M12 20V5M19 20V10',
    plus: 'M12 5v14M5 12h14',
    doctor: 'M6 3h9l4 4v14H6zM9 12h7M9 16h7',
    settings:
      'M3 8h9.4M17.6 8H21M3 16h3.4M11.6 16H21M12.4 8a2.6 2.6 0 1 0 5.2 0a2.6 2.6 0 1 0-5.2 0M6.4 16a2.6 2.6 0 1 0 5.2 0a2.6 2.6 0 1 0-5.2 0',
    close: 'M6 6l12 12M18 6L6 18',
  }
</script>

<script lang="ts">
  let { name, size = 24 }: { name: keyof typeof paths; size?: number } = $props()
</script>

<!-- Always beside a label, so never announced itself. -->
<svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"><path d={paths[name]} /></svg>

<style>
  svg {
    display: block;
    flex: none;
    fill: none;
    stroke: currentColor;
    stroke-width: 2;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
</style>
