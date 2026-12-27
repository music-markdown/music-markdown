import { MediaQuery } from "svelte/reactivity";
import { Stored } from "./stored.svelte.js";

export const THEMES = ["light", "dark", "system"] as const;
export type Theme = (typeof THEMES)[number];

export const THEME_LABELS: Record<Theme, string> = {
  light: "Light",
  dark: "Dark",
  system: "System",
};

export const gitHubToken = new Stored("gitHubToken", "");

// app.html reads it too, to set the theme before the app loads.
export const theme = new Stored<Theme>("themeName", "system");

export const LAYOUTS = ["scroll", "halves"] as const;
export type Layout = (typeof LAYOUTS)[number];

export const LAYOUT_LABELS: Record<Layout, string> = {
  scroll: "Scroll",
  halves: "Half pages",
};

/** Columns are for scrolling only: with pages too, it's unclear what to read next. */
export const layout = new Stored<Layout>("layout", "scroll");

const systemDark = new MediaQuery("prefers-color-scheme: dark");

export function isDark(): boolean {
  return theme.value === "system" ? systemDark.current : theme.value === "dark";
}
