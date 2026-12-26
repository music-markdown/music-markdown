<script lang="ts">
  import { folderAddress } from "#lib/addresses.js";
  import { fetchBranches } from "#lib/github.js";
  import { gitHubToken } from "#lib/settings.svelte.js";
  import { getPageTitle } from "#lib/song-title.js";
  import { ArrowLeft, GitBranch } from "@lucide/svelte";
  import {
    Alert,
    Button,
    LinearProgress,
    List,
    ListItem,
    TopAppBar,
  } from "kosui";
  import type { PageProps } from "./$types.js";

  const { params }: PageProps = $props();

  const repo = $derived(`${params.owner}/${params.name}`);
  const branches = $derived(fetchBranches(repo, gitHubToken.value));
</script>

<svelte:head>
  <title>{getPageTitle(repo)}</title>
</svelte:head>

<TopAppBar>
  {#snippet leading()}
    <Button
      href="/"
      icon={ArrowLeft}
      variant="plain"
      tooltip="Home"
      aria-label="Home"
    />
  {/snippet}
  {repo}
</TopAppBar>

<main class="mx-auto max-w-3xl p-4">
  {#await branches}
    <LinearProgress aria-label="Loading" />
  {:then names}
    <List aria-label="Branches">
      {#each names as name (name)}
        <ListItem href={folderAddress(repo, name)}>
          {#snippet leading()}<GitBranch size={24} />{/snippet}
          {name}
        </ListItem>
      {/each}
    </List>
  {:catch error}
    <Alert color="error">{error.message}</Alert>
  {/await}
</main>
