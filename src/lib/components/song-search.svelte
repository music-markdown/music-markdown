<script lang="ts">
  import { goto } from "$app/navigation";
  import { songAddress } from "#lib/addresses.js";
  import {
    ALL_SONGS,
    getCommands,
    RECENT_SONGS,
  } from "#lib/commands.svelte.js";
  import { fetchTree, isSong, type TreeItem } from "#lib/github.js";
  import { savedBranch } from "#lib/library.svelte.js";
  import { recentSongs } from "#lib/live-songs.svelte.js";
  import { Music, Search } from "@lucide/svelte";
  import { Action, Button } from "kosui";

  const { repo, branch }: { repo: string; branch: string } = $props();

  const commands = getCommands();

  const saved = $derived(savedBranch(repo, branch));
  let items = $state.raw<TreeItem[]>([]);
  let request = $derived(
    saved ? Promise.resolve(saved.items) : fetchTree(repo, branch),
  );

  export function refresh() {
    request = fetchTree(repo, branch);
  }

  $effect(() => {
    let current = true;
    request.then(
      (found) => current && (items = found),
      (error) => console.error("Songs can't be searched:", error),
    );
    return () => (current = false);
  });

  function open(path: string, category: string) {
    return new Action({
      id: path,
      category,
      // Search only finds words that follow a space.
      name: path.replace(/\.md$/i, "").replaceAll("/", " / "),
      icon: Music,
      callback: () => goto(songAddress(repo, branch, path)),
    });
  }

  commands.offer(() => {
    const recent = recentSongs(repo, branch);
    const others = items
      .filter(isSong)
      .filter(({ path }) => !recent.includes(path));
    return [
      ...recent.map((path) => open(path, RECENT_SONGS)),
      ...others.map(({ path }) => open(path, ALL_SONGS)),
    ];
  });
</script>

<Button
  icon={Search}
  variant="plain"
  tooltip="Search"
  aria-label="Search"
  onclick={() => (commands.searching = true)}
/>
