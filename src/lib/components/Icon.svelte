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
    previous: 'M15 5l-7 7 7 7',
    next: 'M9 5l7 7-7 7',
    info: 'M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0M12 11v5M12 7.5v.1',
    heart: 'M12 20C4 14 3 10.5 3 8.5A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 9 1.5C21 10.5 20 14 12 20z',
    wave: 'M3 15v-6M7.5 19V7M12 17V5M16.5 19V9M21 15V7',
    phone: 'M8 3h8a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM12 9v6M9 12h6',
    share: 'M8 9H6v12h12V9h-2M12 15V3M8 7l4-4 4 4',
    add: 'M7 3h10a4 4 0 0 1 4 4v10a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V7a4 4 0 0 1 4-4zM12 8v8M8 12h8',
    restore: 'M4 12a8 8 0 1 0 2.5-5.8L4 8.5M4 4v4.5h4.5M12 8v4.5l3 1.5',
    key: 'M12 8a4 4 0 1 0-8 0a4 4 0 1 0 8 0M11 11l9 9M17 17l2.5-2.5M14 14l2.2-2.2',
    copy: 'M9 9h11v11H9zM5 15H4V4h11v1',
    check: 'M5 12.5l4.5 4.5L19 7.5',
  }
  export type IconName = keyof typeof paths
</script>

<script lang="ts">
  let { name, size = 24 }: { name: IconName; size?: number } = $props()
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
