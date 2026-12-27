<script lang="ts">
  import {
    layout,
    split,
    SPLIT_LABELS,
    SPLITS,
    theme,
    THEME_LABELS,
    THEMES,
  } from "#lib/settings.svelte.js";
  import {
    COLUMNS,
    DEFAULTS,
    layoutOf,
    LAYOUT_LABELS,
    LAYOUTS,
    SPEED,
    ZOOM,
    type Layout,
    type SongPrefs,
  } from "#lib/song-prefs.svelte.js";
  import { Minus, Plus, RotateCcw } from "@lucide/svelte";
  import { Button, ButtonGroup, Slider, ToggleButton } from "kosui";

  interface Props {
    prefs: SongPrefs;
    onChange: (change: Partial<SongPrefs>) => void;
  }

  let { prefs, onChange }: Props = $props();

  // Each step doubles the size, so halving and doubling are as far apart.
  const ZOOM_MARKS = [-2, -1, 0, 1, 2].map((value) => ({
    value,
    label: percent(2 ** value),
  }));

  const SPEED_MARKS = [3, 6, 12, 24, 48].map((speed) => ({
    value: Math.log2(speed),
    label: `${speed}`,
  }));

  function choose(chosen: Layout) {
    if (chosen === "halves") layout.value = "halves";
    else if (chosen === "scroll") onChange({ columns: 1 });
    else onChange({ columns: Math.max(COLUMNS[0], prefs.columns) });
  }

  function percent(zoom: number) {
    return `${Math.round(zoom * 100)}%`;
  }
</script>

<div class="flex flex-col gap-5 text-sm">
  <div class="flex items-center gap-1">
    <span class="grow">Transpose</span>
    <Button
      icon={Minus}
      variant="plain"
      aria-label="Transpose down"
      onclick={() => onChange({ transpose: prefs.transpose - 1 })}
    />
    <output class="w-8 text-center tabular-nums" aria-label="Transposed by">
      {prefs.transpose > 0 ? `+${prefs.transpose}` : prefs.transpose}
    </output>
    <Button
      icon={Plus}
      variant="plain"
      aria-label="Transpose up"
      onclick={() => onChange({ transpose: prefs.transpose + 1 })}
    />
    <Button
      icon={RotateCcw}
      variant="plain"
      aria-label="Reset transpose"
      disabled={prefs.transpose === DEFAULTS.transpose}
      onclick={() => onChange({ transpose: DEFAULTS.transpose })}
    />
  </div>

  <div class="flex flex-col gap-2">
    Layout
    <ButtonGroup
      value={layoutOf(prefs)}
      onChange={choose}
      aria-label="Layout"
      class="w-full"
    >
      {#each LAYOUTS as name (name)}
        <ToggleButton value={name} class="flex-1 px-1">
          {LAYOUT_LABELS[name]}
        </ToggleButton>
      {/each}
    </ButtonGroup>
  </div>

  {#if layoutOf(prefs) === "columns"}
    <div class="flex flex-col gap-2">
      Columns
      <ButtonGroup
        value={prefs.columns}
        onChange={(columns: number) => onChange({ columns })}
        aria-label="Columns"
        class="w-full"
      >
        {#each COLUMNS as columns (columns)}
          <ToggleButton value={columns} class="min-w-0 flex-1 px-0">
            {columns}
          </ToggleButton>
        {/each}
      </ButtonGroup>
    </div>
  {:else if layoutOf(prefs) === "scroll"}
    <div class="flex flex-col gap-2">
      <div class="flex items-center">
        <span class="grow">Autoscroll, in lines a minute</span>
        <Button
          icon={RotateCcw}
          variant="plain"
          aria-label="Reset autoscroll speed"
          disabled={prefs.speed === DEFAULTS.speed}
          onclick={() => onChange({ speed: DEFAULTS.speed })}
        />
      </div>
      <Slider
        bind:value={
          () => Math.log2(prefs.speed),
          (value) => onChange({ speed: 2 ** value })
        }
        min={Math.log2(SPEED.min)}
        max={Math.log2(SPEED.max)}
        step={0.01}
        marks={SPEED_MARKS}
        format={(value) => `${Math.round(2 ** value)}`}
        aria-label="Autoscroll speed"
      />
    </div>
  {:else}
    <div class="flex flex-col gap-2">
      Arrangement
      <ButtonGroup
        bind:value={split.value}
        aria-label="Arrangement"
        class="w-full"
      >
        {#each SPLITS as name (name)}
          <ToggleButton value={name} class="flex-1 px-1">
            {SPLIT_LABELS[name]}
          </ToggleButton>
        {/each}
      </ButtonGroup>
    </div>
  {/if}

  <div class="flex flex-col gap-2">
    <div class="flex items-center">
      <span class="grow">Zoom</span>
      <Button
        icon={RotateCcw}
        variant="plain"
        aria-label="Reset zoom"
        disabled={prefs.zoom === DEFAULTS.zoom}
        onclick={() => onChange({ zoom: DEFAULTS.zoom })}
      />
    </div>
    <Slider
      bind:value={
        () => Math.log2(prefs.zoom), (value) => onChange({ zoom: 2 ** value })
      }
      min={Math.log2(ZOOM.min)}
      max={Math.log2(ZOOM.max)}
      step={0.01}
      marks={ZOOM_MARKS}
      format={(value) => percent(2 ** value)}
      aria-label="Zoom"
    />
  </div>

  <div class="flex flex-col gap-2">
    Theme
    <ButtonGroup bind:value={theme.value} aria-label="Theme" class="w-full">
      {#each THEMES as name (name)}
        <ToggleButton value={name} class="flex-1 px-1">
          {THEME_LABELS[name]}
        </ToggleButton>
      {/each}
    </ButtonGroup>
  </div>
</div>
