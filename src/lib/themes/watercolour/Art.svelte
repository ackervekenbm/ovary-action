<!-- Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
     SPDX-License-Identifier: AGPL-3.0-or-later -->

<script lang="ts">
  import flowers from './flowers.svg'
</script>

<img src={flowers} alt="" />

<style>
  img {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
    -webkit-mask: linear-gradient(#000 88%, transparent);
    mask: linear-gradient(#000 88%, transparent);
  }
  @media (prefers-color-scheme: dark) {
    img {
      opacity: 0.62;
    }
  }
</style>
