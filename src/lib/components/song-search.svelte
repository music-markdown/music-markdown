<script lang="ts">
  import { goto } from "$app/navigation";
  import { parentOf, songAddress } from "#lib/addresses.js";
  import { getCommands } from "#lib/commands.svelte.js";
  import { fetchSongPaths } from "#lib/github.js";
  import { gitHubToken } from "#lib/settings.svelte.js";
  import { Music, Search } from "@lucide/svelte";
  import { Action, Button } from "kosui";

  const { repo, branch }: { repo: string; branch: string } = $props();

  const commands = getCommands();

  let paths = $state.raw<string[]>([]);
  let request = $derived(fetchSongPaths(repo, branch, gitHubToken.value));

  export function refresh() {
    request = fetchSongPaths(repo, branch, gitHubToken.value);
  }

  $effect(() => {
    let current = true;
    request.then(
      (found) => current && (paths = found),
      (error) => console.error("Songs can't be searched:", error),
    );
    return () => (current = false);
  });

  commands.offer(() =>
    paths.map(
      (path) =>
        new Action({
          id: path,
          category: parentOf(path),
          name: path.split("/").at(-1)?.replace(/\.md$/i, ""),
          description: path,
          icon: Music,
          // Until something is typed, a long list would bury the commands.
          enabled: () => commands.query !== "",
          callback: () => goto(songAddress(repo, branch, path)),
        }),
    ),
  );
</script>

<Button
  icon={Search}
  variant="plain"
  tooltip="Search"
  aria-label="Search"
  onclick={() => (commands.searching = true)}
/>
