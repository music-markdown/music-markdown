<script lang="ts">
  import { Commands, setCommands } from "#lib/commands.svelte.js";
  import { isDark, theme, THEME_LABELS, THEMES } from "#lib/settings.svelte.js";
  import { Moon, Search, Sun, SunMoon } from "@lucide/svelte";
  import {
    Action,
    CommandPalette,
    DialogProvider,
    Shortcut,
    ToastProvider,
  } from "kosui";
  import type { Snippet } from "svelte";
  import "../app.css";

  const { children }: { children: Snippet } = $props();

  const THEME_ICONS = { light: Sun, dark: Moon, system: SunMoon };

  const commands = setCommands(new Commands());
  commands.offer(() => [
    new Action({
      id: "search",
      category: "App",
      name: "Search",
      icon: Search,
      shortcut: new Shortcut({ key: "k", mod: true }),
      // Search needn't list itself.
      enabled: () => !commands.searching,
      callback: () => (commands.searching = true),
    }),
    ...THEMES.map(
      (name) =>
        new Action({
          id: `theme.${name}`,
          category: "Theme",
          name: THEME_LABELS[name],
          icon: THEME_ICONS[name],
          selected: () => theme.value === name,
          callback: () => (theme.value = name),
        }),
    ),
  ]);

  $effect(() => {
    document.documentElement.classList.toggle("dark", isDark());
  });
</script>

<ToastProvider>
  <DialogProvider>
    {@render children()}
    <CommandPalette
      registry={commands.registry}
      bind:open={commands.searching}
      label="Search"
      placeholder="Search songs and commands"
    />
  </DialogProvider>
</ToastProvider>
