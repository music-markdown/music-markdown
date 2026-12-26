<script lang="ts">
  import type { Snippet } from "svelte";

  interface Props {
    /** While hidden, the page gets the toolbar's space back. */
    shown?: boolean;
    leading: Snippet;
    /** Left out where the page shows it already. */
    title?: string;
    trailing?: Snippet;
  }

  const { shown = true, leading, title, trailing }: Props = $props();

  const GROUP =
    "pointer-events-auto flex h-12 items-center gap-1 rounded-full bg-m3-surface-container shadow-elevation-3";
</script>

<!-- Clicks between the groups reach the page -->
<header
  class="pointer-events-none sticky top-0 z-10 ps-[calc(env(safe-area-inset-left)+0.5rem)] pe-[calc(env(safe-area-inset-right)+0.5rem)] pt-[env(safe-area-inset-top)]"
>
  <!-- Hidden but not unmounted, which keeps its shortcuts and a video going -->
  <div
    class={[
      "grid grid-cols-[1fr_minmax(0,auto)_1fr] items-end gap-2",
      shown ? "h-14" : "invisible h-0",
    ]}
  >
    <div class={[GROUP, "justify-self-start px-1"]}>{@render leading()}</div>
    {#if title}
      <!-- A phone has no room for it beside the other groups -->
      <div class={[GROUP, "min-w-0 px-5 text-lg", trailing && "max-sm:hidden"]}>
        <span class="truncate">{title}</span>
      </div>
    {/if}
    {#if trailing}
      <div class={[GROUP, "col-start-3 justify-self-end px-1"]}>
        {@render trailing()}
      </div>
    {/if}
  </div>
</header>
