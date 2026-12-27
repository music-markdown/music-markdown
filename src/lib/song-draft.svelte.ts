import { isWithin } from "./addresses.js";
import type { SongFile } from "./github.js";
import { Stored } from "./stored.svelte.js";

const UNSAVED = "unsaved/";

/** A song being edited. Unsaved changes stay in local storage. */
export class SongDraft {
  /** The song as last seen on GitHub. */
  published: SongFile = $state.raw() as SongFile;
  // The sha is the version the changes were made to.
  readonly #unsaved: Stored<SongFile | null>;

  /** @param song the song's repository, branch and path, separated by slashes */
  constructor(song: string, published: SongFile) {
    this.published = published;
    this.#unsaved = new Stored<SongFile | null>(UNSAVED + song, null);
  }

  get markdown() {
    return this.#unsaved.value?.markdown ?? this.published.markdown;
  }

  set markdown(markdown: string) {
    const sha = this.#unsaved.value?.sha ?? this.published.sha;
    this.#unsaved.value =
      markdown === this.published.markdown ? null : { markdown, sha };
  }

  get changed() {
    return this.#unsaved.value !== null;
  }

  /** Whether the song changed on GitHub after these changes were started. */
  get outdated() {
    const unsaved = this.#unsaved.value;
    return unsaved !== null && unsaved.sha !== this.published.sha;
  }

  /** Records a save, keeping anything typed since it started. */
  markSaved(saved: SongFile) {
    const { markdown } = this;
    this.published = saved;
    this.#unsaved.value = null;
    this.markdown = markdown;
  }
}

/** Keeps unsaved changes when their songs, or a folder they're in, move. */
export function moveDrafts(from: string, to: string) {
  const old = UNSAVED + from;
  for (const key of Object.keys(localStorage)) {
    if (!isWithin(key, old)) continue;
    localStorage.setItem(
      UNSAVED + to + key.slice(old.length),
      localStorage.getItem(key)!,
    );
    localStorage.removeItem(key);
  }
}
