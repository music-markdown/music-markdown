<script lang="ts">
  import { isDark } from "#lib/settings.svelte.js";
  import type { Snippet } from "svelte";
  import "../app.css";

  const { children }: { children: Snippet } = $props();

  $effect(() => {
    document.documentElement.classList.toggle("dark", isDark());
  });
</script>

{@render children()}
