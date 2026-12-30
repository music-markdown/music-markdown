import { type Action, Registry } from "kosui";
import { createContext } from "svelte";

const COMMANDS = "Commands";
export const RECENT_SONGS = "Recently added";
export const ALL_SONGS = "All songs";
/** The groups in search, in order. */
export const CATEGORIES = [RECENT_SONGS, ALL_SONGS, COMMANDS];

/** Everything that can be found by name in search. */
export class Commands {
  readonly registry = new Registry();
  searching = $state(false);

  /**
   * Offers the actions while the calling component is mounted. They're listed
   * as commands unless they have a category.
   */
  offer(actions: () => Action[]) {
    $effect(() => {
      const offered = actions();
      for (const action of offered) action.category ||= COMMANDS;
      return this.registry.register(...offered);
    });
  }
}

export const [getCommands, setCommands] = createContext<Commands>();
