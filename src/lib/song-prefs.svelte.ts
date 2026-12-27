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
export const COLUMNS = [1, 2, 3, 4, 5, 6, 7, 8];
export const ZOOM = { min: 0.25, max: 4 };
export const SPEED = { min: 3, max: 48 };

/** With more columns, the song isn't read straight down. */
export function canAutoscroll({ columns }: SongPrefs) {
  return layout.value === "scroll" && columns === 1;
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
