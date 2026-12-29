<script lang="ts">
  import { CATEGORIES, Commands, setCommands } from "#lib/commands.svelte.js";
  import AppCommands from "#lib/components/app-commands.svelte";
  import LiveUpdates from "#lib/components/live-updates.svelte";
  import { isDark } from "#lib/settings.svelte.js";
  import { CommandPalette, DialogProvider, ToastProvider } from "kosui";
  import type { Snippet } from "svelte";
  import "../app.css";

  const { children }: { children: Snippet } = $props();

  const commands = setCommands(new Commands());

  $effect(() => {
    document.documentElement.classList.toggle("dark", isDark());
  });
</script>

<ToastProvider>
  <DialogProvider>
    <AppCommands />
    <LiveUpdates />
    {@render children()}
    <CommandPalette
      registry={commands.registry}
      categories={CATEGORIES}
      bind:open={commands.searching}
      label="Search"
      placeholder="Search songs and commands"
    />
  </DialogProvider>
</ToastProvider>
