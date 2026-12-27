<script module lang="ts">
  // Kept from song to song, so a set plays on without them.
  const controls = $state({ shown: true });
</script>

<script lang="ts">
  import { goto } from "$app/navigation";
  import { page } from "$app/state";
  import { getCommands } from "#lib/commands.svelte.js";
  import AppMenu from "#lib/components/app-menu.svelte";
  import AutoScroll from "#lib/components/auto-scroll.svelte";
  import RepoCommands from "#lib/components/repo-commands.svelte";
  import SongCommands from "#lib/components/song-commands.svelte";
  import SongPages from "#lib/components/song-pages.svelte";
  import SongSearch from "#lib/components/song-search.svelte";
  import SongSettings from "#lib/components/song-settings.svelte";
  import SongVideo from "#lib/components/song-video.svelte";
  import Song from "#lib/components/song.svelte";
  import { folderAddress, parentOf } from "#lib/addresses.js";
  import Toolbar from "#lib/components/toolbar.svelte";
  import { layout } from "#lib/settings.svelte.js";
  import {
    layoutOf,
    setSongPrefs,
    songPrefs,
    type SongPrefs,
  } from "#lib/song-prefs.svelte.js";
  import { getYouTubeId } from "#lib/song-html.js";
  import { SongSource } from "#lib/song-source.svelte.js";
  import { getPageTitle, getSongTitle } from "#lib/song-title.js";
  import { ArrowLeft, PanelTop, SlidersHorizontal } from "@lucide/svelte";
  import {
    Action,
    Alert,
    Button,
    LinearProgress,
    Sheet,
    Shortcut,
  } from "kosui";
  import { flushSync } from "svelte";
  import type { PageProps } from "./$types.js";

  const { params }: PageProps = $props();

  const repo = $derived(`${params.owner}/${params.name}`);
  const song = $derived(`${repo}/${params.branch}/${params.path}`);
  const source = new SongSource(() => ({ ...params, repo }));
  const markdown = $derived(source.file?.markdown);
  const title = $derived(markdown && getSongTitle(markdown));
  const youTubeId = $derived(markdown && getYouTubeId(markdown));

  let settingsOpen = $state(false);
  let main: HTMLElement;
  let pages: SongPages | undefined = $state();
  const paged = $derived(layout.value === "halves" && markdown !== undefined);

  getCommands().offer(() => [
    new Action({
      id: "song.display",
      category: "Song",
      name: "Display",
      icon: SlidersHorizontal,
      shortcut: new Shortcut({ key: "m" }),
      callback: () => (settingsOpen = true),
    }),
    new Action({
      id: "song.controls",
      category: "Song",
      name: "Show or hide the controls",
      icon: PanelTop,
      shortcut: new Shortcut({ key: "h" }),
      callback: toggleControls,
    }),
  ]);

  // Partway through a song, the words stay where they are.
  function toggleControls() {
    const { top } = main.getBoundingClientRect();
    controls.shown = !controls.shown;
    flushSync();
    if (scrollY > 0) scrollBy(0, main.getBoundingClientRect().top - top);
  }

  // Tapping a chord shows its diagram, and dragging can select words.
  function tap({ target, clientX }: MouseEvent) {
    const used = (target as Element).closest("a, button, .chord, .tooltip");
    if (used || !getSelection()?.isCollapsed) return;
    const third = Math.floor((clientX / innerWidth) * 3);
    if (pages && third !== 1) pages.turn(third === 0 ? -1 : 1);
    else toggleControls();
  }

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
    if (others.columns !== undefined) layout.value = "scroll";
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

<Toolbar {title} shown={controls.shown}>
  {#snippet leading()}
    <Button
      href={folderAddress(repo, params.branch, parentOf(params.path))}
      icon={ArrowLeft}
      variant="plain"
      tooltip="Back to song list"
      aria-label="Back to song list"
    />
  {/snippet}
  {#snippet trailing()}
    <SongSearch {repo} branch={params.branch} />
    {#if youTubeId}
      {#key youTubeId}<SongVideo {youTubeId} />{/key}
    {/if}
    {#if markdown !== undefined && layoutOf(prefs) === "scroll"}
      {#key song}
        <AutoScroll
          speed={prefs.speed}
          zoom={prefs.zoom}
          onStart={() => controls.shown && toggleControls()}
        />
      {/key}
    {/if}
    <Button
      icon={SlidersHorizontal}
      variant="plain"
      tooltip="Display"
      aria-label="Display"
      onclick={() => (settingsOpen = true)}
    />
    <AppMenu />
  {/snippet}
</Toolbar>

<RepoCommands {repo} />
<SongCommands
  {repo}
  branch={params.branch}
  path={params.path}
  {prefs}
  onChange={change}
/>

<!-- Dimmed but not blurred, so a change shows on the song behind -->
<Sheet
  bind:open={settingsOpen}
  modal
  aria-label="Display"
  class="backdrop:bg-black/30 backdrop:backdrop-blur-none"
>
  <SongSettings {prefs} onChange={change} />
</Sheet>

<!-- With a video, leaves room to scroll the end of the song clear of it -->
<!-- "h" does the same from the keyboard -->
<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
<main
  bind:this={main}
  class={[
    paged
      ? "fixed inset-0 touch-manipulation pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)]"
      : [
          "p-2 [overflow-anchor:none]",
          controls.shown ? "min-h-[calc(100dvh-3.5rem)]" : "min-h-dvh",
          youTubeId && "pb-52",
        ],
  ]}
  onclick={tap}
>
  {#if markdown !== undefined && paged}
    {#key song}
      <SongPages
        bind:this={pages}
        source={markdown}
        transpose={prefs.transpose}
        zoom={prefs.zoom}
        onTurn={() => (controls.shown = false)}
      />
    {/key}
  {:else if markdown !== undefined}
    <Song source={markdown} {...prefs} />
  {:else if source.error}
    <Alert color="error">{source.error}</Alert>
  {:else}
    <LinearProgress aria-label="Loading" />
  {/if}
</main>
