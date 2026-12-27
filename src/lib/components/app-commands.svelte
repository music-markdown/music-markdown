<script lang="ts">
  import {
    CHOOSE_REPOSITORIES,
    currentAccount,
    finishLogin,
    isLoggedIn,
    logIn,
    logOut,
    useToken,
  } from "#lib/account.svelte.js";
  import { getCommands } from "#lib/commands.svelte.js";
  import { isValidGithubToken } from "#lib/github.js";
  import { syncLibrary } from "#lib/library.svelte.js";
  import { keepOnDevice } from "#lib/offline-app.js";
  import { repos } from "#lib/repos.svelte.js";
  import {
    gitHubToken,
    theme,
    THEME_LABELS,
    THEMES,
  } from "#lib/settings.svelte.js";
  import {
    BookMarked,
    Keyboard,
    KeyRound,
    LogIn,
    LogOut,
    Moon,
    Search,
    Sun,
    SunMoon,
  } from "@lucide/svelte";
  import { Action, getDialogs, getToasts, Shortcut, ShortcutHint } from "kosui";
  import { onMount, untrack } from "svelte";

  const commands = getCommands();
  const dialogs = getDialogs();
  const toasts = getToasts();

  const NEW_TOKEN =
    "https://github.com/settings/tokens/new?description=Music%20Markdown&scopes=repo";
  /** Long enough to notice, but other messages wait for it to go. */
  const UPDATE_NOTICE = 10_000;
  /** Without a login, GitHub answers only 60 requests an hour. */
  const SYNC_INTERVAL = 5 * 60_000;
  const THEME_ICONS = { light: Sun, dark: Moon, system: SunMoon };

  let tokenProblem = $state("");
  let syncedAt = 0;
  let syncProblem = "";

  onMount(() => {
    keepOnDevice(() =>
      toasts.show({
        message: "A new version is ready",
        action: "Reload",
        duration: UPDATE_NOTICE,
      }),
    );
  });

  $effect(() => {
    void repos.value;
    void currentAccount();
    untrack(sync);
  });

  async function sync() {
    syncedAt = Date.now();
    let problem = "";
    try {
      await syncLibrary();
    } catch (error) {
      problem = (error as Error).message;
    }
    if (problem && problem !== syncProblem) toasts.show({ message: problem });
    syncProblem = problem;
  }

  function syncAfterAWhile() {
    if (!document.hidden && Date.now() - syncedAt > SYNC_INTERVAL) sync();
  }

  // Before the page makes its first requests, which wait for this.
  returnFromLogin();

  const search = {
    category: "App",
    name: "Search",
    icon: Search,
    // Search needn't list itself.
    enabled: () => !commands.searching,
    callback: () => (commands.searching = true),
  };

  commands.offer(() => [
    new Action({
      ...search,
      id: "search",
      shortcut: new Shortcut({ key: "k", mod: true }),
    }),
    new Action({
      ...search,
      id: "search.slash",
      shortcut: new Shortcut({ key: "/" }),
    }),
    ...(isLoggedIn()
      ? [
          new Action({
            id: "repositories",
            category: "GitHub",
            name: "Choose repositories",
            icon: BookMarked,
            callback: () => open(CHOOSE_REPOSITORIES, "_blank", "noreferrer"),
          }),
          new Action({
            id: "logout",
            category: "GitHub",
            name: "Log out",
            icon: LogOut,
            callback: leave,
          }),
        ]
      : [
          new Action({
            id: "login",
            category: "GitHub",
            name: "Log in with GitHub",
            icon: LogIn,
            callback: logIn,
          }),
          new Action({
            id: "token",
            category: "GitHub",
            name: gitHubToken.value ? "GitHub token" : "Use a token instead",
            icon: KeyRound,
            callback: () => askForToken(),
          }),
        ]),
    new Action({
      id: "shortcuts",
      category: "App",
      name: "Keyboard shortcuts",
      icon: Keyboard,
      shortcut: new Shortcut({ key: "?", shift: true }),
      callback: () =>
        dialogs.alert({
          title: "Keyboard shortcuts",
          message: shortcuts,
          acceptText: "Close",
        }),
    }),
    ...THEMES.map(
      (name) =>
        new Action({
          id: `theme.${name}`,
          category: "Theme",
          name: THEME_LABELS[name],
          icon: THEME_ICONS[name],
          selected: () => theme.value === name,
          callback: () => (theme.value = name),
        }),
    ),
  ]);

  async function returnFromLogin() {
    try {
      const worked = await finishLogin();
      if (worked === undefined) return;
      toasts.show({
        message: worked ? "Logged in to GitHub" : "You weren't logged in",
      });
    } catch (error) {
      toasts.show({ message: (error as Error).message });
    }
  }

  async function leave() {
    try {
      await logOut();
      toasts.show({ message: "Logged out of GitHub" });
    } catch (error) {
      toasts.show({ message: (error as Error).message });
    }
  }

  async function askForToken(value = gitHubToken.value, problem = "") {
    tokenProblem = problem;
    const text = await dialogs.prompt({
      title: "GitHub token",
      message: tokenHelp,
      input: { value, type: "password", autocomplete: "off" },
      acceptText: "Save",
    });
    if (text === undefined) return;
    const token = text.trim();
    if (token && !isValidGithubToken(token)) {
      return askForToken(
        text,
        "That isn't a GitHub token. They start with ghp_ or github_pat_.",
      );
    }
    useToken(token);
    toasts.show({ message: token ? "Token saved" : "Token removed" });
  }
</script>

<svelte:document onvisibilitychange={syncAfterAWhile} />

{#snippet tokenHelp()}
  <div class="flex flex-col gap-2">
    {#if tokenProblem}<p class="text-m3-error">{tokenProblem}</p>{/if}
    <p>
      A token lets you save songs, and open the ones in private repositories.
      <a
        href={NEW_TOKEN}
        target="_blank"
        rel="noreferrer"
        class="text-m3-primary underline"
      >
        Create one on GitHub
      </a>, then paste it here. Leave this empty to remove your token.
    </p>
    <p>
      Anyone who gets hold of it can use your repositories. It's stored in this
      browser, unencrypted.
    </p>
  </div>
{/snippet}

{#snippet shortcuts()}
  <dl
    class="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-2 sm:grid-cols-[1fr_auto_1fr_auto]"
  >
    {#each commands.registry.actions as { id, name, shortcut, enabled } (id)}
      {#if shortcut && enabled()}
        <dt>{name}</dt>
        <dd class="text-right"><ShortcutHint {shortcut} /></dd>
      {/if}
    {/each}
  </dl>
{/snippet}
