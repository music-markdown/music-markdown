/** A value kept in local storage as JSON, under the keys the app has always used. */
export class Stored<T> {
  readonly #key: string;
  readonly #initial: T;
  #value = $state.raw() as T;

  constructor(key: string, initial: T) {
    this.#key = key;
    this.#initial = initial;
    this.reload();
  }

  /** Picks up what another tab has stored. */
  reload() {
    this.#value = read(this.#key) ?? this.#initial;
  }

  get value(): T {
    return this.#value;
  }

  set value(value: T) {
    this.#value = value;
    localStorage.setItem(this.#key, JSON.stringify(value));
  }
}

function read(key: string) {
  const item = localStorage.getItem(key);
  try {
    return item && JSON.parse(item);
  } catch (error) {
    console.error(`Ignoring unreadable ${key} in local storage:`, error);
  }
}
