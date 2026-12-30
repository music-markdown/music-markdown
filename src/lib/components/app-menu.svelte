<script lang="ts">
  import { getCommands } from "#lib/commands.svelte.js";
  import { THEMES } from "#lib/settings.svelte.js";
  import { EllipsisVertical } from "@lucide/svelte";
  import { Action, Button, Menu, MenuActions } from "kosui";

  const SECTIONS = {
    Songs: ["repo.keep", "songs.refresh"],
    Song: ["song.edit", "song.share", "song.github"],
    GitHub: ["login", "token", "repositories", "logout"],
    App: ["shortcuts"],
    Theme: THEMES.map((name) => `theme.${name}`),
  };

  const { registry } = getCommands();
  // Search has fewer, longer groups than the menu.
  const actions = $derived(
    Object.entries(SECTIONS).flatMap(([category, ids]) =>
      ids
        .map((id) => registry.get(id))
        .filter((action) => !!action)
        .map((action) => new Action({ ...action, category })),
    ),
  );
</script>

<Menu placement="bottom-end">
  {#snippet trigger(props)}
    <Button
      {...props}
      icon={EllipsisVertical}
      variant="plain"
      aria-label="More"
    />
  {/snippet}
  <MenuActions {actions} />
</Menu>
