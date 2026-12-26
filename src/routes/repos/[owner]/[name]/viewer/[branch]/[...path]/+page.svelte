<script lang="ts">
  import { goto } from "$app/navigation";
  import { page } from "$app/state";
  import SongSearch from "#lib/components/song-search.svelte";
  import SongSettings from "#lib/components/song-settings.svelte";
  import Song from "#lib/components/song.svelte";
  import { editorAddress, folderAddress, parentOf } from "#lib/addresses.js";
  import { fetchSong } from "#lib/github.js";
  import { gitHubToken } from "#lib/settings.svelte.js";
  import {
    setSongPrefs,
    songPrefs,
    type SongPrefs,
  } from "#lib/song-prefs.svelte.js";
  import { getPageTitle, getSongTitle } from "#lib/song-title.js";
  import { ArrowLeft, Pencil, SlidersHorizontal } from "@lucide/svelte";
  import { Alert, Button, LinearProgress, Sheet, TopAppBar } from "kosui";
  import type { PageProps } from "./$types.js";

  const { params }: PageProps = $props();

  const repo = $derived(`${params.owner}/${params.name}`);
  const song = $derived(`${repo}/${params.branch}/${params.path}`);
  const source = $derived(
    fetchSong(repo, params.branch, params.path, gitHubToken.value),
  );

  let title = $state<string>();
  let settingsOpen = $state(false);

  $effect(() => {
    title = undefined;
    let current = true;
    source.then(
      ({ markdown }) => current && (title = getSongTitle(markdown)),
      () => {},
    );
    return () => (current = false);
  });

  // The address decides the key, so a shared link opens in the same one. A song
  // opened without a key gets the one last used here.
  const linkedTranspose = $derived(
    parseTranspose(page.url.searchParams.get("transpose")),
  );
  const prefs = $derived({
    ...songPrefs(song),
    ...(linkedTranspose !== undefined && { transpose: linkedTranspose }),
  });

  $effect(() => {
    const remembered = songPrefs(song).transpose;
    if (linkedTranspose === undefined) {
      if (remembered !== 0) linkTo(remembered);
    } else if (linkedTranspose !== remembered) {
      setSongPrefs(song, { transpose: linkedTranspose });
    }
  });

  function parseTranspose(text: string | null) {
    return text && Number.isInteger(Number(text)) ? Number(text) : undefined;
  }

  function change({ transpose, ...others }: Partial<SongPrefs>) {
    if (transpose !== undefined) linkTo(transpose);
    setSongPrefs(song, others);
  }

  function linkTo(transpose: number) {
    goto(`${page.url.pathname}?transpose=${transpose}`, {
      replace: true,
      reset: false,
    });
  }
</script>

<svelte:head>
  <title>{getPageTitle(title)}</title>
</svelte:head>

<TopAppBar>
  {#snippet leading()}
    <Button
      href={folderAddress(repo, params.branch, parentOf(params.path))}
      icon={ArrowLeft}
      variant="plain"
      tooltip="Back to song list"
      aria-label="Back to song list"
    />
  {/snippet}
  {title ?? ""}
  {#snippet trailing()}
    <SongSearch {repo} branch={params.branch} />
    <Button
      href={editorAddress(repo, params.branch, params.path)}
      icon={Pencil}
      variant="plain"
      tooltip="Edit"
      aria-label="Edit"
    />
    <Button
      icon={SlidersHorizontal}
      variant="plain"
      tooltip="Display"
      aria-label="Display"
      onclick={() => (settingsOpen = true)}
    />
  {/snippet}
</TopAppBar>

<!-- Dimmed but not blurred, so a change shows on the song behind -->
<Sheet
  bind:open={settingsOpen}
  modal
  aria-label="Display"
  class="backdrop:bg-black/30 backdrop:backdrop-blur-none"
>
  <SongSettings {prefs} onChange={change} />
</Sheet>

<main class="p-2">
  {#await source}
    <LinearProgress aria-label="Loading" />
  {:then { markdown }}
    <Song source={markdown} {...prefs} />
  {:catch error}
    <Alert color="error">{error.message}</Alert>
  {/await}
</main>
