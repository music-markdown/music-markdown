<script lang="ts">
  import { getCommands } from "#lib/commands.svelte.js";
  import { ChevronsDown } from "@lucide/svelte";
  import { Action, Button, Shortcut } from "kosui";

  interface Props {
    /** Lines a minute, each with its chords. */
    speed: number;
    zoom: number;
    onStart: () => void;
  }

  const { speed, zoom, onStart }: Props = $props();

  const LINE_HEIGHT = 48;
  // Frames stop while the app is in the background, and shouldn't be made up for.
  const LONGEST_FRAME = 100;

  let scrolling = $state(false);
  const pixelsPerMs = $derived((speed * LINE_HEIGHT * zoom) / 60_000);

  getCommands().offer(() => [
    new Action({
      id: "song.autoscroll",
      category: "Song",
      name: "Start or stop autoscroll",
      icon: ChevronsDown,
      shortcut: new Shortcut({ key: "a" }),
      callback: toggle,
    }),
  ]);

  function toggle() {
    scrolling = !scrolling;
    if (scrolling) onStart();
  }

  $effect(() => {
    if (!scrolling) return;
    let last = performance.now();
    // Browsers may round where a page is scrolled to, so parts of a pixel are
    // kept until there's a whole one.
    let owed = 0;
    let frame = requestAnimationFrame(function step(now) {
      owed += Math.min(Math.max(0, now - last), LONGEST_FRAME) * pixelsPerMs;
      last = now;
      const pixels = Math.floor(owed);
      owed -= pixels;
      if (pixels) scrollBy(0, pixels);
      if (atEnd()) scrolling = false;
      else frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  });

  function atEnd() {
    return scrollY + innerHeight >= document.documentElement.scrollHeight - 1;
  }

  // Nobody touches the screen while it scrolls, so it would turn itself off.
  // The browser lets go of the lock whenever the app is in the background.
  $effect(() => {
    if (!scrolling) return;
    let lock: Promise<WakeLockSentinel | undefined>;
    function keepAwake() {
      if (document.visibilityState !== "visible") return;
      lock = navigator.wakeLock.request("screen").catch((error) => {
        console.warn("The screen may turn off:", error);
        return undefined;
      });
    }
    keepAwake();
    document.addEventListener("visibilitychange", keepAwake);
    return () => {
      document.removeEventListener("visibilitychange", keepAwake);
      lock?.then((held) => held?.release());
    };
  });
</script>

<Button
  icon={ChevronsDown}
  variant={scrolling ? "tonal" : "plain"}
  tooltip="Autoscroll"
  aria-label="Autoscroll"
  aria-pressed={scrolling}
  onclick={toggle}
/>
