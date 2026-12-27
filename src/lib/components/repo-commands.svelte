<script lang="ts">
  import { getCommands } from "#lib/commands.svelte.js";
  import { repos } from "#lib/repos.svelte.js";
  import { BookmarkPlus } from "@lucide/svelte";
  import { Action, getToasts } from "kosui";

  const { repo }: { repo: string } = $props();

  const toasts = getToasts();

  getCommands().offer(() =>
    repos.value.includes(repo)
      ? []
      : [
          new Action({
            id: "repo.keep",
            category: "Songs",
            name: "Add this repository",
            icon: BookmarkPlus,
            callback: () => {
              repos.value = [...repos.value, repo];
              toasts.show({ message: `Added ${repo}. Saving its songs…` });
            },
          }),
        ],
  );
</script>
