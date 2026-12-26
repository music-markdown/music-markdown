<script lang="ts">
  import { getCommands } from "#lib/commands.svelte.js";
  import { SquarePlay } from "@lucide/svelte";
  import { Action, Button, Shortcut } from "kosui";

  const { youTubeId }: { youTubeId: string } = $props();

  let playing = $state(false);

  getCommands().offer(() => [
    new Action({
      id: "song.video",
      category: "Song",
      name: "Show or hide the video",
      icon: SquarePlay,
      shortcut: new Shortcut({ key: "y" }),
      callback: toggle,
    }),
  ]);

  function toggle() {
    playing = !playing;
  }
</script>

<Button
  icon={SquarePlay}
  variant={playing ? "tonal" : "plain"}
  tooltip="Video"
  aria-label="Video"
  aria-pressed={playing}
  onclick={toggle}
/>
{#if playing}
  <iframe
    title="YouTube"
    src="https://www.youtube.com/embed/{encodeURIComponent(
      youTubeId,
    )}?autoplay=1"
    allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
    class="visible fixed right-2 bottom-2 z-10 aspect-video w-80 rounded-lg shadow-elevation-3"
  ></iframe>
{/if}
