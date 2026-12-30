<script lang="ts">
  import {
    isHalfTurned,
    lastTurn,
    pagesShown,
    pageStarts,
    sheetCount,
    turnOfKey,
    type Block,
  } from "#lib/page-turns.js";
  import { isDark, split, type Split } from "#lib/settings.svelte.js";
  import { renderSong } from "#lib/song-html.js";
  import { Alert } from "kosui";

  interface Props {
    source: string;
    transpose: number;
    zoom: number;
    onTurn: () => void;
  }

  const { source, transpose, zoom, onTurn }: Props = $props();

  const MARGIN = 12;

  const SPLIT_CLASSES: Record<Split, string> = {
    auto: "portrait:flex-col portrait:divide-y-4 landscape:divide-x-4",
    beside: "divide-x-4",
    stacked: "flex-col divide-y-4",
  };

  let halfWidth = $state(0);
  let halfHeight = $state(0);

  // Pages are laid out at their size before zooming, so sheet music scales with
  // the text.
  const width = $derived(Math.max(1, (halfWidth - 2 * MARGIN) / zoom));
  const height = $derived(Math.max(1, (halfHeight - 2 * MARGIN) / zoom));

  const song = $derived(
    renderSong(source, { transpose, dark: isDark(), maxWidth: width }),
  );

  // Each half holds the whole song and shows the slice that is its page.
  const halves: HTMLElement[] = $state([]);
  const copies: HTMLElement[] = $state([]);
  let songHeight = $state(0);
  let blocks = $state.raw<Block[]>([]);
  const starts = $derived(pageStarts(blocks, height));

  // The block at the top of the page being read, so that a change of size keeps
  // the place.
  let place = $state(0);
  const turned = $derived(
    Math.min(
      starts.findLastIndex((start) => start <= place),
      lastTurn(starts.length),
    ),
  );
  const pages = $derived(pagesShown(turned));
  const halfTurned = $derived(isHalfTurned(turned));

  $effect(() => {
    if (songHeight && song.html) blocks = measure(copies[0]);
  });

  function measure(copy: HTMLElement): Block[] {
    const origin = copy.getBoundingClientRect().top;
    return [...copy.querySelectorAll(":scope > *, .line")]
      .filter((element) => !element.querySelector(".line"))
      .flatMap((element) =>
        element.clientHeight > height && element.children.length
          ? [...element.children]
          : element,
      )
      .map((element) => ({ element, box: element.getBoundingClientRect() }))
      .filter(({ box }) => box.height > 0)
      .map(({ element, box }) => ({
        top: (box.top - origin) / zoom,
        bottom: (box.bottom - origin) / zoom,
        isHeading: element.matches("h1, h2, h3, h4, h5, h6"),
        isStart: !element.matches(".line + .line, .event"),
      }));
  }

  function slice(page: number) {
    const top = blocks[starts[page]]?.top ?? 0;
    const bottom = blocks[(starts[page + 1] ?? blocks.length) - 1]?.bottom ?? 0;
    return { top, height: Math.min(bottom - top, height) };
  }

  export function turn(by: number) {
    onTurn();
    const before = pages;
    place = starts[Math.max(0, Math.min(turned + by, lastTurn(starts.length)))];
    halves.filter((_, half) => pages[half] !== before[half]).forEach(flash);
  }

  // Draws the eye to the half that has moved on.
  function flash(half: HTMLElement) {
    half.animate(
      [{ background: "var(--md-sys-color-primary-container)" }, {}],
      { duration: 700, easing: "ease-out" },
    );
  }

  function onkeydown(event: KeyboardEvent) {
    const by = turnOfKey(event.key);
    const used = (event.target as Element).closest?.(
      "input, dialog, [popover]",
    );
    if (!by || used || event.defaultPrevented) return;
    event.preventDefault();
    turn(by);
  }
</script>

<svelte:window {onkeydown} />

<div
  class={[
    "flex h-full",
    SPLIT_CLASSES[split.value],
    halfTurned ? "divide-m3-primary" : "divide-transparent",
  ]}
>
  {#each pages as page, half (half)}
    {const { top, height: shown } = $derived(slice(page))}
    <div
      class="relative min-h-0 min-w-0 flex-1 basis-0 overflow-clip"
      bind:this={halves[half]}
      bind:clientWidth={halfWidth}
      bind:clientHeight={halfHeight}
    >
      <div
        class={[
          "absolute origin-top-left overflow-clip",
          page >= starts.length && "invisible",
        ]}
        style:top="{MARGIN}px"
        style:left="{MARGIN}px"
        style:width="{width}px"
        style:height="{shown}px"
        style:transform="scale({zoom})"
      >
        <div
          bind:this={copies[half]}
          bind:clientHeight={songHeight}
          class="song song-pages flow-root"
          style:transform="translateY({-top}px)"
          style:--page-height="{height}px"
        >
          {#if song.error}
            <Alert color="error">
              This song couldn't be rendered, so its source is shown. {song.error}
            </Alert>
          {/if}
          <!-- eslint-disable-next-line svelte/no-at-html-tags -- renderSong sanitizes it -->
          {@html song.html}
        </div>
      </div>
      {#if starts.length > 2 && (halfTurned || half === 1)}
        <div
          class="absolute right-2 bottom-1 rounded-full bg-m3-surface-container px-2 text-xs text-m3-on-surface-variant tabular-nums"
        >
          {Math.floor(page / 2) + 1} / {sheetCount(starts.length)}
        </div>
      {/if}
    </div>
  {/each}
</div>
