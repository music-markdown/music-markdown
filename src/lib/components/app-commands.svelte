<script lang="ts">
  import { getCommands } from "#lib/commands.svelte.js";
  import { isValidGithubToken } from "#lib/github.js";
  import { keepOnDevice } from "#lib/offline-app.js";
  import {
    gitHubToken,
    theme,
    THEME_LABELS,
    THEMES,
  } from "#lib/settings.svelte.js";
  import {
    Keyboard,
    KeyRound,
    Moon,
    Search,
    Sun,
    SunMoon,
  } from "@lucide/svelte";
  import { Action, getDialogs, getToasts, Shortcut, ShortcutHint } from "kosui";
  import { onMount } from "svelte";

  const commands = getCommands();
  const dialogs = getDialogs();
  const toasts = getToasts();

  const NEW_TOKEN =
    "https://github.com/settings/tokens/new?description=Music%20Markdown&scopes=repo";
  /** Long enough to notice, but other messages wait for it to go. */
  const UPDATE_NOTICE = 10_000;
  const THEME_ICONS = { light: Sun, dark: Moon, system: SunMoon };

  let tokenProblem = $state("");

  onMount(() => {
    keepOnDevice(() =>
      toasts.show({
        message: "A new version is ready",
        action: "Reload",
        duration: UPDATE_NOTICE,
      }),
    );
  });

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
    new Action({
      id: "token",
      category: "App",
      name: "GitHub token",
      icon: KeyRound,
      callback: () => askForToken(),
    }),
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
    gitHubToken.value = token;
    toasts.show({ message: token ? "Token saved" : "Token removed" });
  }
</script>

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
