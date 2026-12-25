<!-- Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
     SPDX-License-Identifier: AGPL-3.0-or-later -->

<script lang="ts">
  import type { LayoutProps } from './$types'
  import '../app.css'

  let { children }: LayoutProps = $props()
</script>

<main>
  {@render children()}
</main>
