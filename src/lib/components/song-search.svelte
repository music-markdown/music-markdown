<script lang="ts">
  import { goto } from "$app/navigation";
  import { parentOf, songAddress } from "#lib/addresses.js";
  import { getCommands } from "#lib/commands.svelte.js";
  import { fetchTree, isSong, type TreeItem } from "#lib/github.js";
  import { savedBranch } from "#lib/library.svelte.js";
  import { gitHubToken } from "#lib/settings.svelte.js";
  import { Music, Search } from "@lucide/svelte";
  import { Action, Button } from "kosui";

  const { repo, branch }: { repo: string; branch: string } = $props();

  const commands = getCommands();

  const saved = $derived(savedBranch(repo, branch));
  let items = $state.raw<TreeItem[]>([]);
  let request = $derived(
    saved
      ? Promise.resolve(saved.items)
      : fetchTree(repo, branch, gitHubToken.value),
  );

  export function refresh() {
    request = fetchTree(repo, branch, gitHubToken.value);
  }

  $effect(() => {
    let current = true;
    request.then(
      (found) => current && (items = found),
      (error) => console.error("Songs can't be searched:", error),
    );
    return () => (current = false);
  });

  commands.offer(() =>
    items.filter(isSong).map(
      ({ path }) =>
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
