<script lang="ts">
  import {
    folderAddress,
    parentOf,
    repoAddress,
    songAddress,
  } from "#lib/addresses.js";
  import SongSearch from "#lib/components/song-search.svelte";
  import { fetchFolder } from "#lib/github.js";
  import { gitHubToken } from "#lib/settings.svelte.js";
  import { getPageTitle } from "#lib/song-title.js";
  import { ArrowLeft, FileMusic, Folder } from "@lucide/svelte";
  import {
    Alert,
    Breadcrumbs,
    Button,
    LinearProgress,
    List,
    ListItem,
    TopAppBar,
  } from "kosui";
  import type { PageProps } from "./$types.js";

  const { params }: PageProps = $props();

  const repo = $derived(`${params.owner}/${params.name}`);
  const branch = $derived(params.branch);
  const items = $derived(
    fetchFolder(repo, branch, params.path, gitHubToken.value),
  );

  const folders = $derived(params.path ? params.path.split("/") : []);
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
</script>

<svelte:head>
  <title>{getPageTitle(title)}</title>
</svelte:head>

<TopAppBar>
  {#snippet leading()}
    <Button
      href={params.path
        ? folderAddress(repo, branch, parentOf(params.path))
        : "/"}
      icon={ArrowLeft}
      variant="plain"
      tooltip="Back"
      aria-label="Back"
    />
  {/snippet}
  {title}
  {#snippet trailing()}
    <SongSearch {repo} {branch} />
  {/snippet}
</TopAppBar>

<main class="mx-auto max-w-3xl p-4">
  <Breadcrumbs path={crumbs} class="mb-2 px-4 text-sm" />
  {#await items}
    <LinearProgress aria-label="Loading" />
  {:then found}
    <List aria-label={title}>
      {#each found as { name, path, type } (path)}
        <ListItem
          href={type === "dir"
            ? folderAddress(repo, branch, path)
            : songAddress(repo, branch, path)}
        >
          {#snippet leading()}
            {#if type === "dir"}<Folder size={24} />{:else}<FileMusic
                size={24}
              />{/if}
          {/snippet}
          {type === "dir" ? name : name.replace(/\.md$/i, "")}
        </ListItem>
      {/each}
    </List>
  {:catch error}
    <Alert color="error">{error.message}</Alert>
  {/await}
</main>
