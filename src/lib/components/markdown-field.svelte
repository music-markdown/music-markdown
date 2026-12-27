<script lang="ts">
  import { highlightSong, type Highlight } from "#lib/song-highlight.js";
  import { Textarea } from "kosui";

  type Props = { value: string };

  let { value = $bindable() }: Props = $props();

  const COLORS: Record<Highlight, string> = {
    heading: "text-m3-tertiary",
    "chord-marker": "text-m3-secondary",
    chord: "text-m3-primary",
    annotation: "text-m3-on-surface-variant",
    "invalid-chord":
      "text-m3-error underline decoration-wavy decoration-from-font",
    "voice-marker": "text-m3-on-surface-variant",
    ignored: "text-m3-on-surface-variant",
  };

  const lines = $derived(highlightSong(value));
  let scrollTop = $state(0);
  let scrollLeft = $state(0);
</script>

<!-- The text is drawn behind the textarea, whose own text is transparent, so
     typing, selecting and undoing all stay the browser's own. -->
<div class="relative min-h-0">
  <div
    aria-hidden="true"
    class="pointer-events-none absolute inset-0 overflow-hidden rounded-sm bg-m3-surface-container-lowest px-4 py-3 font-mono text-base whitespace-pre text-m3-on-surface"
  >
    <div style:transform="translate({-scrollLeft}px, {-scrollTop}px)">
      {#each lines as line, i (i)}
        <div class="min-h-lh">
          {#each line as { text, highlight }, j (j)}
            {#if highlight}<span class={COLORS[highlight]}>
                {text}
              </span>{:else}{text}{/if}
          {/each}
        </div>
      {/each}
    </div>
  </div>
  <Textarea
    bind:value
    aria-label="Song Markdown"
    class="relative size-full resize-none bg-transparent font-mono text-transparent caret-m3-on-surface selection:bg-m3-primary/25"
    wrap="off"
    spellcheck="false"
    autocapitalize="off"
    onscroll={(event) => {
      ({ scrollTop, scrollLeft } = event.currentTarget);
    }}
  />
</div>
