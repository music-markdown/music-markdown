<script lang="ts">
  import { getCommands } from "#lib/commands.svelte.js";
  import { THEMES } from "#lib/settings.svelte.js";
  import { EllipsisVertical } from "@lucide/svelte";
  import { Button, Menu, MenuActions } from "kosui";

  const LISTED = [
    "repo.keep",
    "songs.refresh",
    "song.edit",
    "song.share",
    "song.github",
    "login",
    "token",
    "repositories",
    "logout",
    "shortcuts",
    ...THEMES.map((name) => `theme.${name}`),
  ];

  const { registry } = getCommands();
  const actions = $derived(
    LISTED.map((id) => registry.get(id)).filter((action) => !!action),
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
