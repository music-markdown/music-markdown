<script lang="ts">
  import { isWithin, parentOf } from "#lib/addresses.js";
  import { fetchTree, type FolderItem } from "#lib/github.js";
  import { savedBranch } from "#lib/library.svelte.js";
  import { Folder } from "@lucide/svelte";
  import { Button, Dialog, Input, LinearProgress, List, ListItem } from "kosui";

  interface Props {
    repo: string;
    branch: string;
    item: FolderItem;
    title: string;
    onchoose: (folder: string) => void;
  }

  const { repo, branch, item, title, onchoose }: Props = $props();

  let open = $state(false);
  let text = $state("");
  let folders = $state.raw<Promise<string[]>>();

  export function show() {
    text = "";
    folders = destinations();
    open = true;
  }

  async function destinations() {
    const items =
      savedBranch(repo, branch)?.items ?? (await fetchTree(repo, branch));
    return [
      "",
      ...items
        .filter(({ type }) => type === "tree")
        .map(({ path }) => path)
        .sort((a, b) => a.localeCompare(b)),
    ].filter(
      (folder) =>
        folder !== parentOf(item.path) && !isWithin(folder, item.path),
    );
  }

  function describe(folder: string) {
    return folder || "Top level";
  }

  function matching(folders: string[]) {
    const typed = text.trim().toLowerCase();
    return folders.filter((folder) =>
      describe(folder).toLowerCase().includes(typed),
    );
  }

  function choose(folder: string) {
    open = false;
    onchoose(folder);
  }
</script>

<Dialog bind:open {title}>
  <Input
    bind:value={text}
    class="w-full"
    placeholder="Find a folder"
    aria-label="Find a folder"
    autocapitalize="off"
    autocomplete="off"
    spellcheck="false"
  />
  {#await folders}
    <LinearProgress class="mt-4" aria-label="Loading" />
  {:then found}
    <List class="mt-2 h-[40dvh] overflow-y-auto" aria-label="Folders">
      {#each matching(found ?? []) as folder (folder)}
        <ListItem onclick={() => choose(folder)}>
          {#snippet leading()}<Folder size={24} />{/snippet}
          {describe(folder)}
        </ListItem>
      {:else}
        <li class="p-4">No other folders found.</li>
      {/each}
    </List>
  {:catch error}
    <p class="mt-4" role="alert">{error.message}</p>
  {/await}
  {#snippet actions(select)}
    <Button variant="plain" onclick={() => select(undefined)}>Cancel</Button>
  {/snippet}
</Dialog>
