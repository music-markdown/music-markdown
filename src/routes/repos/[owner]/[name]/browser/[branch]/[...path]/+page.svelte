<script lang="ts">
  import { goto } from "$app/navigation";
  import {
    editorAddress,
    folderAddress,
    isValidName,
    NAME_RULE,
    parentOf,
    repoAddress,
    songAddress,
    songName,
  } from "#lib/addresses.js";
  import { getCommands } from "#lib/commands.svelte.js";
  import AppMenu from "#lib/components/app-menu.svelte";
  import FileMenu from "#lib/components/file-menu.svelte";
  import PullToRefresh from "#lib/components/pull-to-refresh.svelte";
  import RepoCommands from "#lib/components/repo-commands.svelte";
  import SongSearch from "#lib/components/song-search.svelte";
  import Toolbar from "#lib/components/toolbar.svelte";
  import {
    AccessError,
    fetchFolder,
    inListOrder,
    type FolderItem,
  } from "#lib/github.js";
  import { recentSongs } from "#lib/live-songs.svelte.js";
  import { currentAccount, isLoggedIn } from "#lib/account.svelte.js";
  import { offerLogin, offerRepositories } from "#lib/offers.js";
  import {
    folderItems,
    publishSong,
    savedBranch,
    syncRepo,
  } from "#lib/library.svelte.js";
  import { repos } from "#lib/repos.svelte.js";
  import { getPageTitle } from "#lib/song-title.js";
  import {
    ArrowLeft,
    FileMusic,
    Folder,
    Plus,
    RefreshCw,
  } from "@lucide/svelte";
  import {
    Action,
    Alert,
    Breadcrumbs,
    Button,
    Fab,
    getDialogs,
    getToasts,
    LinearProgress,
    List,
    ListItem,
    Shortcut,
  } from "kosui";
  import type { PageProps } from "./$types.js";

  const { params }: PageProps = $props();

  const commands = getCommands();
  const dialogs = getDialogs();
  const toasts = getToasts();

  const repo = $derived(`${params.owner}/${params.name}`);
  const branch = $derived(params.branch);
  // Links from earlier versions of the app end with a slash.
  const path = $derived(params.path.replace(/\/$/, ""));
  const saved = $derived(savedBranch(repo, branch));
  const savedItems = $derived(saved && folderItems(saved, path));
  let items = $derived(
    savedItems?.length ? savedItems : fetchFolder(repo, branch, path),
  );

  const recent = $derived(recentSongs(repo, branch));

  let search: SongSearch;

  const folders = $derived(path ? path.split("/") : []);
  const title = $derived(folders.at(-1) ?? params.name);
  const crumbs = $derived([
    { title: "Home", href: "/" },
    { title: repo, href: repoAddress(repo) },
    { title: branch, href: folderAddress(repo, branch) },
    ...folders.map((title, index) => ({
      title,
      href: folderAddress(repo, branch, folders.slice(0, index + 1).join("/")),
    })),
  ]);

  commands.offer(() => [
    new Action({
      id: "songs.new",
      name: "New song",
      icon: Plus,
      shortcut: new Shortcut({ key: "n" }),
      callback: () => create(),
    }),
    new Action({
      id: "songs.refresh",
      name: "Refresh",
      icon: RefreshCw,
      shortcut: new Shortcut({ key: "r" }),
      callback: refresh,
    }),
  ]);

  /** Without a saved copy to update, shows new songs without asking GitHub. */
  function withRecent(found: FolderItem[]): FolderItem[] {
    if (saved) return found;
    const missing = recent.filter(
      (song) =>
        parentOf(song) === path && !found.some((item) => item.path === song),
    );
    return [
      ...found,
      ...missing.map((path) => ({
        name: path.split("/").at(-1)!,
        path,
        type: "file" as const,
      })),
    ].sort(inListOrder);
  }

  async function refresh() {
    if (repos.value.includes(repo)) {
      try {
        await syncRepo(repo);
      } catch (error) {
        toasts.show({ message: (error as Error).message });
        return;
      }
    }
    if (saved) {
      toasts.show({ message: "Songs are up to date" });
      return;
    }
    reload();
  }

  function reload() {
    if (saved) return;
    items = fetchFolder(repo, branch, path);
    search.refresh();
  }

  async function create(value = "", problem = "") {
    if (!currentAccount()) return offerLogin(toasts);
    const text = await dialogs.prompt({
      title: "New song",
      message:
        problem ||
        `Name the song. It will be added to ${title}. To put it in a new folder, type the folder first, like Folk/Song.`,
      input: { value, placeholder: "Song name" },
      acceptText: "Create",
    });
    if (text === undefined) return;
    const names = text.split("/").map((name) => name.trim());
    if (!names.every(isValidName)) return create(text, NAME_RULE);
    const path = `${[...folders, ...names].join("/")}.md`;
    try {
      await publishSong(repo, branch, path, {
        markdown: `---\n---\n\n# ${names.at(-1)}\n`,
      });
    } catch (error) {
      if (error instanceof AccessError && isLoggedIn()) {
        return offerRepositories(toasts, repo);
      }
      return create(text, (error as Error).message);
    }
    goto(editorAddress(repo, branch, path));
  }
</script>

<svelte:head>
  <title>{getPageTitle(title)}</title>
</svelte:head>

<RepoCommands {repo} />
<PullToRefresh onRefresh={refresh} />

<Toolbar>
  {#snippet leading()}
    <Button
      href={path ? folderAddress(repo, branch, parentOf(path)) : "/"}
      icon={ArrowLeft}
      variant="plain"
      tooltip="Back"
      aria-label="Back"
    />
  {/snippet}
  {#snippet trailing()}
    <SongSearch bind:this={search} {repo} {branch} />
    <Button
      icon={RefreshCw}
      variant="plain"
      tooltip="Refresh"
      aria-label="Refresh"
      onclick={refresh}
    />
    <AppMenu />
  {/snippet}
</Toolbar>

<main class="mx-auto min-h-[calc(100dvh-3.5rem)] max-w-3xl p-4 pb-24">
  <Breadcrumbs path={crumbs} class="mb-2 px-4 text-sm" />
  {#if !path && recent.length}
    <h2 id="recent" class="px-4 pt-2 text-sm font-medium">Recently added</h2>
    <List aria-labelledby="recent" class="mb-2">
      {#each recent as song (song)}
        <ListItem href={songAddress(repo, branch, song)}>
          {#snippet leading()}<FileMusic size={24} />{/snippet}
          {songName(song)}
        </ListItem>
      {/each}
    </List>
    <h2 class="px-4 pt-2 text-sm font-medium">All songs</h2>
  {/if}
  {#await items}
    <LinearProgress aria-label="Loading" />
  {:then found}
    <List aria-label={title}>
      {#each withRecent(found) as item (item.path)}
        <ListItem
          href={item.type === "dir"
            ? folderAddress(repo, branch, item.path)
            : songAddress(repo, branch, item.path)}
        >
          {#snippet leading()}
            {#if item.type === "dir"}<Folder size={24} />{:else}<FileMusic
                size={24}
              />{/if}
          {/snippet}
          {#snippet trailing()}
            <FileMenu {repo} {branch} {item} onchange={reload} />
          {/snippet}
          {item.type === "dir" ? item.name : songName(item.path)}
        </ListItem>
      {/each}
    </List>
  {:catch error}
    <Alert color="error">{error.message}</Alert>
  {/await}
</main>
<Fab
  icon={Plus}
  class="top-auto bottom-4 mr-4 ml-auto"
  onclick={() => create()}
>
  New song
</Fab>
