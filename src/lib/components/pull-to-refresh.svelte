<script lang="ts">
  import { ArrowDown } from "@lucide/svelte";
  import { CircularProgress } from "kosui";

  const { onRefresh }: { onRefresh: () => Promise<void> } = $props();

  /** How far to pull, in pixels, before letting go refreshes. */
  const FAR_ENOUGH = 80;

  // Only an app on an iPhone or iPad's home screen has this set. Everywhere
  // else, the browser refreshes the page when it's pulled down.
  const isNeeded = "standalone" in navigator && navigator.standalone === true;

  let start: Touch | undefined;
  let pulled = $state(0);
  let refreshing = $state(false);

  function ontouchstart({ touches, target }: TouchEvent) {
    pulled = 0;
    if (!isNeeded || refreshing) return;
    const inLayer = (target as Element).closest("dialog, [popover]");
    const canPull = scrollY <= 0 && touches.length === 1 && !inLayer;
    start = canPull ? touches[0] : undefined;
  }

  function ontouchmove({ touches }: TouchEvent) {
    if (!start) return;
    const down = touches[0].clientY - start.clientY;
    const across = Math.abs(touches[0].clientX - start.clientX);
    if (touches.length > 1 || (!pulled && across > down)) return cancel();
    pulled = Math.max(0, down);
  }

  async function ontouchend() {
    const refresh = pulled >= FAR_ENOUGH;
    cancel();
    if (!refresh) return;
    refreshing = true;
    try {
      await onRefresh();
    } finally {
      refreshing = false;
    }
  }

  function cancel() {
    start = undefined;
    pulled = 0;
  }
</script>

<svelte:window
  {ontouchstart}
  {ontouchmove}
  {ontouchend}
  ontouchcancel={cancel}
/>

{#if pulled || refreshing}
  <div
    class="pointer-events-none fixed inset-x-0 top-[env(safe-area-inset-top)] z-20 mx-auto grid size-10 place-items-center rounded-full bg-m3-surface-container-high text-m3-primary shadow-elevation-3"
    style:translate="0 {refreshing
      ? FAR_ENOUGH
      : Math.min(pulled, FAR_ENOUGH)}px"
  >
    {#if refreshing}
      <CircularProgress size="xs" aria-label="Refreshing" />
    {:else}
      <ArrowDown
        size={24}
        class={["transition-transform", pulled >= FAR_ENOUGH && "rotate-180"]}
      />
    {/if}
  </div>
{/if}
