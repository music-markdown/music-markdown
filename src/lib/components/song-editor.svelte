<script lang="ts">
  import { goto } from "$app/navigation";
  import { songAddress } from "#lib/addresses.js";
  import { getCommands } from "#lib/commands.svelte.js";
  import asciiTabConvert from "#lib/asciitab.js";
  import {
    ConflictError,
    fetchSong,
    saveSong,
    type SongFile,
  } from "#lib/github.js";
  import { gitHubToken } from "#lib/settings.svelte.js";
  import { SongDraft } from "#lib/song-draft.svelte.js";
  import { songPrefs } from "#lib/song-prefs.svelte.js";
  import { getPageTitle, getSongTitle } from "#lib/song-title.js";
  import { ArrowLeft, RotateCcw, Save, WandSparkles } from "@lucide/svelte";
  import {
    Action,
    Alert,
    Button,
    getToasts,
    Shortcut,
    Textarea,
    TopAppBar,
  } from "kosui";
  import { untrack } from "svelte";
  import Song from "./song.svelte";

  type Props = {
    repo: string;
    branch: string;
    path: string;
    published: SongFile;
  };

  const { repo, branch, path, published }: Props = $props();

  const PREVIEW_DELAY = 250;
  const CONVERT = "Convert from plain chords and lyrics";

  const commands = getCommands();
  const toasts = getToasts();
  const song = $derived(`${repo}/${branch}/${path}`);
  const draft = untrack(() => new SongDraft(song, published));

  let previewed = $state(draft.markdown);
  let saving = $state(false);

  const title = $derived(getSongTitle(previewed) ?? path.split("/").at(-1));

  if (draft.changed) {
    toasts.show({ message: "Your unsaved changes were restored" });
  }

  $effect(() => {
    const { markdown } = draft;
    const timer = setTimeout(() => (previewed = markdown), PREVIEW_DELAY);
    return () => clearTimeout(timer);
  });

  commands.offer(() => [
    new Action({
      id: "editor.save",
      category: "Song",
      name: "Save",
      icon: Save,
      shortcut: new Shortcut({ key: "s", mod: true }),
      // Never disabled, which would leave the shortcut to the browser.
      callback: () => {
        if (draft.changed && !saving) save();
      },
    }),
    new Action({
      id: "editor.convert",
      category: "Song",
      name: CONVERT,
      icon: WandSparkles,
      callback: convert,
    }),
    new Action({
      id: "editor.discard",
      category: "Song",
      name: "Discard changes",
      icon: RotateCcw,
      enabled: () => draft.changed,
      callback: discard,
    }),
    new Action({
      id: "editor.back",
      category: "Song",
      name: "Back to song",
      icon: ArrowLeft,
      callback: () => goto(songAddress(repo, branch, path)),
    }),
  ]);

  function convert() {
    replaceWith(asciiTabConvert(draft.markdown), "Converted the song");
  }

  function discard() {
    replaceWith(draft.published.markdown, "Discarded your changes");
  }

  async function replaceWith(markdown: string, message: string) {
    const before = draft.markdown;
    draft.markdown = markdown;
    if (await toasts.show({ message, action: "Undo" })) draft.markdown = before;
  }

  async function save() {
    if (!gitHubToken.value) return commands.registry.call("token");
    const { markdown } = draft;
    saving = true;
    try {
      const sha = await saveSong(
        repo,
        branch,
        path,
        { markdown, sha: draft.published.sha },
        gitHubToken.value,
      );
      draft.markSaved({ markdown, sha });
      toasts.show({ message: "Saved to GitHub" });
    } catch (error) {
      toasts.show({ message: (error as Error).message });
      if (error instanceof ConflictError) {
        draft.published = await fetchSong(
          repo,
          branch,
          path,
          gitHubToken.value,
        );
      }
    } finally {
      saving = false;
    }
  }
</script>

<svelte:head>
  <title>{getPageTitle(title)}</title>
</svelte:head>

<div class="flex h-dvh flex-col">
  <TopAppBar>
    {#snippet leading()}
      <Button
        href={songAddress(repo, branch, path)}
        icon={ArrowLeft}
        variant="plain"
        tooltip="Back to song"
        aria-label="Back to song"
      />
    {/snippet}
    {title}
    {#snippet trailing()}
      <Button
        icon={WandSparkles}
        variant="plain"
        tooltip={CONVERT}
        aria-label={CONVERT}
        onclick={convert}
      />
      <Button
        icon={RotateCcw}
        variant="plain"
        tooltip="Discard changes"
        aria-label="Discard changes"
        disabled={!draft.changed}
        onclick={discard}
      />
      <Button
        variant="filled"
        disabled={!draft.changed || saving}
        onclick={save}
      >
        Save
      </Button>
    {/snippet}
  </TopAppBar>

  {#if draft.outdated}
    <Alert color="error" class="m-2">
      This song has changed on GitHub since you started editing. Saving will
      replace those changes.
    </Alert>
  {/if}

  <main
    class="grid min-h-0 flex-1 grid-rows-2 gap-2 p-2 md:grid-cols-2 md:grid-rows-1"
  >
    <Textarea
      bind:value={draft.markdown}
      aria-label="Song Markdown"
      class="resize-none font-mono"
      wrap="off"
      spellcheck="false"
      autocapitalize="off"
    />
    <div class="overflow-auto px-2">
      <Song
        source={previewed}
        columns={1}
        zoom={1}
        transpose={songPrefs(song).transpose}
      />
    </div>
  </main>
</div>
