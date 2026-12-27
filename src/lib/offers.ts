import type { Toasts } from "kosui";
import { CHOOSE_REPOSITORIES, logIn } from "./account.svelte.js";

export async function offerLogin(toasts: Toasts) {
  const message = "Log in to GitHub to save songs";
  if (await toasts.show({ message, action: "Log in" })) logIn();
}

/** For someone who's logged in, but hasn't shared the repository with the app. */
export async function offerRepositories(toasts: Toasts, repo: string) {
  const message = `Share ${repo} with this app to save songs in it`;
  if (await toasts.show({ message, action: "Choose repositories" })) {
    open(CHOOSE_REPOSITORIES, "_blank", "noreferrer");
  }
}
