import { type Action, Registry } from "kosui";
import { createContext } from "svelte";

/** Everything that can be found by name in search. */
export class Commands {
  readonly registry = new Registry();
  searching = $state(false);
  query = $state("");

  /** Offers the actions while the calling component is mounted. */
  offer(actions: () => Action[]) {
    $effect(() => this.registry.register(...actions()));
  }
}

export const [getCommands, setCommands] = createContext<Commands>();
