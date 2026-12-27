<script lang="ts">
  import { goto } from "$app/navigation";
  import { folderAddress } from "#lib/addresses.js";
  import { getCommands } from "#lib/commands.svelte.js";
  import AddRepoDialog from "#lib/components/add-repo-dialog.svelte";
  import AppMenu from "#lib/components/app-menu.svelte";
  import Toolbar from "#lib/components/toolbar.svelte";
  import { fetchRepo, isSong } from "#lib/github.js";
  import { isSyncing, savedRepo } from "#lib/library.svelte.js";
  import { repos } from "#lib/repos.svelte.js";
  import { APP_TITLE } from "#lib/song-title.js";
  import { BookMarked, Plus, Trash2 } from "@lucide/svelte";
  import {
    Action,
    Button,
    Fab,
    getToasts,
    List,
    ListItem,
    Shortcut,
  } from "kosui";

  const toasts = getToasts();

  let adding: AddRepoDialog;

  getCommands().offer(() => [
    new Action({
      id: "repo.add",
      category: "App",
      name: "Add a repository",
      icon: Plus,
      shortcut: new Shortcut({ key: "n" }),
      callback: () => adding.show(),
    }),
  ]);

  // Links to earlier versions of the app have the path after a "#".
  if (location.hash.startsWith("#/")) {
    goto(location.hash.slice(1), { replace: true });
  }

  function describe(repo: string) {
    const saved = savedRepo(repo);
    if (!saved) return isSyncing(repo) ? "Saving songs…" : undefined;
    const count = saved.items.filter(isSong).length;
    return `${count} ${count === 1 ? "song" : "songs"} available offline`;
  }

  async function remove(repo: string) {
    const before = repos.value;
    repos.value = before.filter((other) => other !== repo);
    const undo = await toasts.show({
      message: `Removed ${repo} from this list`,
      action: "Undo",
    });
    if (undo) repos.value = before;
  }
</script>

<svelte:head>
  <title>{APP_TITLE}</title>
</svelte:head>

<Toolbar>
  {#snippet leading()}
    <img
      src="/logo.svg"
      alt=""
      class="h-12 max-w-none p-2 dark:brightness-200"
    />
    <h1 class="pe-4 text-lg whitespace-nowrap">Music Markdown</h1>
  {/snippet}
  {#snippet trailing()}<AppMenu />{/snippet}
</Toolbar>

<main class="mx-auto min-h-[calc(100dvh-3.5rem)] max-w-3xl p-4 pb-24">
  <List>
    {#each repos.value as repo (repo)}
      {#snippet leading()}<BookMarked size={24} />{/snippet}
      {#snippet trailing()}
        <Button
          icon={Trash2}
          variant="plain"
          tooltip="Remove from this list"
          aria-label="Remove {repo} from this list"
          onclick={() => remove(repo)}
        />
      {/snippet}
      {#await savedRepo(repo) ?? fetchRepo(repo)}
        <ListItem {leading} {trailing}>{repo}</ListItem>
      {:then { branch }}
        <ListItem
          href={folderAddress(repo, branch)}
          {leading}
          {trailing}
          supporting={describe(repo)}
        >
          {repo}
        </ListItem>
      {:catch error}
        <ListItem {leading} {trailing} supporting={error.message}>
          {repo}
        </ListItem>
      {/await}
    {:else}
      <li class="p-4 text-m3-on-surface-variant">
        Add a GitHub repository of songs to begin.
      </li>
    {/each}
  </List>
</main>
<AddRepoDialog bind:this={adding} />
<Fab
  icon={Plus}
  class="top-auto bottom-4 mr-4 ml-auto"
  onclick={() => adding.show()}
>
  Add a repository
</Fab>
