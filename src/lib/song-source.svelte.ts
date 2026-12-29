import { untrack } from "svelte";
import { currentAccount } from "./account.svelte.js";
import type { SongFile } from "./github.js";
import { openSong, savedSha } from "./library.svelte.js";
import { lastEdit } from "./live-songs.svelte.js";

interface Address {
  repo: string;
  branch: string;
  path: string;
}

/**
 * The song at an address. It stays on screen while a newer version loads, so
 * someone reading doesn't lose their place.
 */
export class SongSource {
  file: SongFile | undefined = $state.raw();
  error = $state("");
  #shown = "";

  constructor(address: () => Address) {
    const version = $derived.by(() => {
      const { repo, branch, path } = address();
      return savedSha(repo, branch, path) ?? lastEdit(repo, branch, path);
    });

    $effect(() => {
      const { repo, branch, path } = address();
      void version;
      void currentAccount();
      const song = `${repo}/${branch}/${path}`;
      if (song !== this.#shown) {
        this.#shown = song;
        this.file = undefined;
      }
      this.error = "";
      let current = true;
      untrack(() => openSong(repo, branch, path)).then(
        (file) => {
          if (current) this.file = file;
        },
        (error) => {
          if (current) this.error = (error as Error).message;
        },
      );
      return () => (current = false);
    });
  }
}
