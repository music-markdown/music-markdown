<script lang="ts">
  import { goto } from "$app/navigation";
  import { folderAddress } from "#lib/addresses.js";
  import { getCommands } from "#lib/commands.svelte.js";
  import AppMenu from "#lib/components/app-menu.svelte";
  import Toolbar from "#lib/components/toolbar.svelte";
  import { fetchRepo, isSong } from "#lib/github.js";
  import { isSyncing, savedRepo } from "#lib/library.svelte.js";
  import { parseRepo, repos } from "#lib/repos.svelte.js";
  import { gitHubToken } from "#lib/settings.svelte.js";
  import { APP_TITLE } from "#lib/song-title.js";
  import { BookMarked, Plus, Trash2 } from "@lucide/svelte";
  import {
    Action,
    Button,
    Fab,
    getDialogs,
    getToasts,
    List,
    ListItem,
    Shortcut,
  } from "kosui";

  const dialogs = getDialogs();
  const toasts = getToasts();

  getCommands().offer(() => [
    new Action({
      id: "repo.add",
      category: "App",
      name: "Add a repository",
      icon: Plus,
      shortcut: new Shortcut({ key: "n" }),
      callback: () => add(),
    }),
  ]);

  // Links to earlier versions of the app have the path after a "#".
  if (location.hash.startsWith("#/")) {
    goto(location.hash.slice(1), { replace: true });
  }

  async function add(value = "", problem = "") {
    const text = await dialogs.prompt({
      title: "Add a repository",
      message:
        problem || "Paste its address on GitHub, or type its owner and name.",
      input: { value, placeholder: "owner/name" },
      acceptText: "Add",
    });
    if (text === undefined) return;
    const repo = parseRepo(text);
    if (!repo) return add(text, "That isn't a GitHub repository.");
    if (repos.value.includes(repo)) return;
    try {
      await fetchRepo(repo, gitHubToken.value);
    } catch (error) {
      return add(text, (error as Error).message);
    }
    repos.value = [...repos.value, repo];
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
      {#await savedRepo(repo) ?? fetchRepo(repo, gitHubToken.value)}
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
<Fab icon={Plus} class="top-auto bottom-4 mr-4 ml-auto" onclick={() => add()}>
  Add a repository
</Fab>
