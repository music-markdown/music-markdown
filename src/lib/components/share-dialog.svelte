<script lang="ts">
  import { Check, Copy, Share } from "@lucide/svelte";
  import { Button, Dialog } from "kosui";
  import { encode } from "uqr";

  let { url, open = $bindable() }: { url: string; open: boolean } = $props();

  let copied = $state(false);

  const qr = $derived(encode(url, { border: 2 }));
  // One path of unit squares, one per dark module.
  const modules = $derived(
    qr.data
      .flatMap((row, y) =>
        row.map((dark, x) => (dark ? `M${x},${y}h1v1h-1z` : "")),
      )
      .join(""),
  );

  async function copy() {
    await navigator.clipboard.writeText(url);
    copied = true;
  }
</script>

<Dialog bind:open title="Share song">
  <div class="flex flex-col items-center gap-3">
    <p>Scan to open this song, in the key it's in now, on another device.</p>
    <!-- Dark on light whatever the theme, which every scanner reads. -->
    <svg
      class="size-64"
      viewBox="0 0 {qr.size} {qr.size}"
      shape-rendering="crispEdges"
      role="img"
      aria-label="QR code for {url}"
    >
      <rect width={qr.size} height={qr.size} fill="white" />
      <path d={modules} fill="black" />
    </svg>
  </div>
  {#snippet actions(select)}
    {#if "share" in navigator}
      <Button
        variant="plain"
        icon={Share}
        onclick={() => navigator.share({ url })}
      >
        Share…
      </Button>
    {/if}
    <Button variant="plain" icon={copied ? Check : Copy} onclick={copy}>
      {copied ? "Copied" : "Copy link"}
    </Button>
    <Button variant="filled" onclick={() => select(undefined)}>Done</Button>
  {/snippet}
</Dialog>
