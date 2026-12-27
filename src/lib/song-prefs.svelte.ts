import { isWithin } from "./addresses.js";
import { layout } from "./settings.svelte.js";
import { Stored } from "./stored.svelte.js";

export interface SongPrefs {
  columns: number;
  transpose: number;
  zoom: number;
  /** How fast autoscroll goes, in lines a minute. */
  speed: number;
}

export const DEFAULTS: SongPrefs = {
  columns: 1,
  transpose: 0,
  zoom: 1,
  speed: 12,
};
export const COLUMNS = [2, 3, 4, 5, 6, 7, 8];
export const ZOOM = { min: 0.25, max: 4 };
export const SPEED = { min: 3, max: 48 };

export const LAYOUTS = ["scroll", "columns", "halves"] as const;
export type Layout = (typeof LAYOUTS)[number];

export const LAYOUT_LABELS: Record<Layout, string> = {
  scroll: "Scroll",
  columns: "Columns",
  halves: "Half pages",
};

export function layoutOf({ columns }: SongPrefs): Layout {
  if (layout.value === "halves") return "halves";
  return columns === 1 ? "scroll" : "columns";
}

const stored = new Stored<Record<string, Partial<SongPrefs>>>("songPrefs", {});

export function songPrefs(song: string): SongPrefs {
  return { ...DEFAULTS, ...stored.value[song] };
}

/** Remembers a change to how a song is shown, keeping only what isn't the default. */
export function setSongPrefs(song: string, change: Partial<SongPrefs>) {
  const changed = Object.entries({ ...songPrefs(song), ...change }).filter(
    ([key, value]) => value !== DEFAULTS[key as keyof SongPrefs],
  );
  const { [song]: _, ...others } = stored.value;
  stored.value = changed.length
    ? { ...others, [song]: Object.fromEntries(changed) }
    : others;
}

/** Keeps how songs are shown when they, or a folder they're in, move. */
export function moveSongPrefs(from: string, to: string) {
  stored.value = Object.fromEntries(
    Object.entries(stored.value).map(([song, prefs]) => [
      isWithin(song, from) ? to + song.slice(from.length) : song,
      prefs,
    ]),
  );
}
