<script lang="ts">
  import { CHOOSE_REPOSITORIES, isLoggedIn } from "#lib/account.svelte.js";
  import { fetchRepo, fetchSharedRepos } from "#lib/github.js";
  import { parseRepo, repos } from "#lib/repos.svelte.js";
  import { BookMarked } from "@lucide/svelte";
  import { Button, Dialog, Input, List, ListItem } from "kosui";

  const id = $props.id();

  let open = $state(false);
  let text = $state("");
  let problem = $state("");
  let checking = $state(false);
  let shared = $state.raw<string[]>();
  let listProblem = $state("");

  const suggestions = $derived(
    shared?.filter(
      (repo) =>
        !repos.value.includes(repo) &&
        repo.toLowerCase().includes(text.trim().toLowerCase()),
    ),
  );

  export function show() {
    text = "";
    problem = "";
    open = true;
    list();
  }

  async function list() {
    if (!isLoggedIn()) return;
    listProblem = "";
    try {
      shared = await fetchSharedRepos();
    } catch (error) {
      listProblem = (error as Error).message;
    }
  }

  // People leave to choose repositories on GitHub, then come back for them.
  function listAgain() {
    if (open && !document.hidden) list();
  }

  async function submit(event: SubmitEvent) {
    event.preventDefault();
    const repo = parseRepo(text);
    if (!repo) {
      problem = "That isn't a GitHub repository.";
      return;
    }
    checking = true;
    try {
      await fetchRepo(repo);
      add(repo);
    } catch (error) {
      problem = (error as Error).message;
    } finally {
      checking = false;
    }
  }

  function add(repo: string) {
    if (!repos.value.includes(repo)) repos.value = [...repos.value, repo];
    open = false;
  }
</script>

<svelte:document onvisibilitychange={listAgain} />

<Dialog bind:open title="Add a repository">
  <form id="{id}-form" class="flex flex-col gap-4" onsubmit={submit}>
    <p id="{id}-message" role={problem ? "alert" : undefined}>
      {problem || "Paste its address on GitHub, or type its owner and name."}
    </p>
    <Input
      bind:value={text}
      class="w-full"
      placeholder="owner/name"
      aria-labelledby="{id}-message"
      autocapitalize="off"
      autocomplete="off"
      spellcheck="false"
    />
  </form>
  {#if isLoggedIn()}
    {#if listProblem}
      <p class="mt-4">{listProblem}</p>
    {:else if shared?.length === 0}
      <p class="mt-4">Repositories you share with this app will appear here.</p>
    {:else if suggestions?.length}
      <List
        class="mt-2 max-h-[40dvh] overflow-y-auto"
        aria-label="Your repositories"
      >
        {#each suggestions as repo (repo)}
          <ListItem onclick={() => add(repo)}>
            {#snippet leading()}<BookMarked size={24} />{/snippet}
            {repo}
          </ListItem>
        {/each}
      </List>
    {/if}
    <Button
      variant="plain"
      class="mt-2"
      href={CHOOSE_REPOSITORIES}
      target="_blank"
      rel="noreferrer"
    >
      Choose repositories
    </Button>
  {/if}
  {#snippet actions(select)}
    <Button variant="plain" onclick={() => select(undefined)}>Cancel</Button>
    <Button variant="filled" type="submit" form="{id}-form" disabled={checking}>
      Add
    </Button>
  {/snippet}
</Dialog>
