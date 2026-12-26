import { Stored } from "./stored.svelte.js";

/** The repositories listed on the home page, as "owner/name". */
export const repos = new Stored<string[]>("repos", []);

/** Reads "owner/name" from what someone typed or pasted, such as a GitHub address. */
export function parseRepo(text: string): string | undefined {
  return /^(?:(?:https?:\/\/)?(?:www\.)?github\.com\/)?([\w.-]+\/[\w.-]+?)(?:\.git)?(?:\/.*)?$/.exec(
    text.trim(),
  )?.[1];
}
