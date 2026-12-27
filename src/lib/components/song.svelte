<script module lang="ts">
  import { installTooltipHandlers, renderSong } from "#lib/song-html.js";

  installTooltipHandlers();

  const COLUMN_GAP = 20;
</script>

<script lang="ts">
  import { isDark } from "#lib/settings.svelte.js";
  import type { SongPrefs } from "#lib/song-prefs.svelte.js";
  import { Alert } from "kosui";

  type Props = { source: string } & Omit<SongPrefs, "speed">;

  let { source, columns, transpose, zoom }: Props = $props();

  // Zooming leaves the layout width alone, so sheet music scales with the text.
  let width = $state(0);

  const song = $derived(
    renderSong(source, {
      transpose,
      dark: isDark(),
      maxWidth: (width - COLUMN_GAP * (columns - 1)) / columns,
    }),
  );
</script>

{#if song.error}
  <Alert color="error" class="mb-4">
    This song couldn't be rendered, so its source is shown. {song.error}
  </Alert>
{/if}
<div
  class="origin-top-left"
  style:transform="scale({zoom})"
  style:width="{100 / zoom}%"
>
  <div
    bind:offsetWidth={width}
    class="song"
    style:columns
    style:column-gap="{COLUMN_GAP}px"
    style:column-rule="1px dashed var(--md-sys-color-outline-variant)"
  >
    <!-- eslint-disable-next-line svelte/no-at-html-tags -- renderSong sanitizes it -->
    {@html song.html}
  </div>
</div>
