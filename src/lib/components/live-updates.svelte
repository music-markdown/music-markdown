<script lang="ts">
  import { dev } from "$app/env";
  import { goto } from "$app/navigation";
  import { page } from "$app/state";
  import { currentAccount } from "#lib/account.svelte.js";
  import { folderAddress, songAddress, songName } from "#lib/addresses.js";
  import { savedSha } from "#lib/library.svelte.js";
  import { listen } from "#lib/live-songs.svelte.js";
  import { getToasts } from "kosui";
  import { untrack } from "svelte";

  const toasts = getToasts();

  const repo = $derived(
    page.params.owner && `${page.params.owner}/${page.params.name}`,
  );

  $effect(() => {
    // The dev server has nothing to connect to.
    if (!repo || dev) return;
    void currentAccount();
    return untrack(() => listen(repo, announce));
  });

  async function announce(branch: string, paths: string[]) {
    if (!repo) return;
    // Whoever added a song has it already.
    const [path, ...others] = paths.filter(
      (path) => path !== page.params.path && !savedSha(repo, branch, path),
    );
    if (!path) return;
    const [message, action, address] = others.length
      ? [
          `${others.length + 1} songs were added`,
          "Show",
          folderAddress(repo, branch),
        ]
      : [
          `${songName(path)} was added`,
          "Open",
          songAddress(repo, branch, path),
        ];
    if (await toasts.show({ message, action })) goto(address);
  }
</script>
