<script lang="ts">
  import SongEditor from "#lib/components/song-editor.svelte";
  import { fetchSong } from "#lib/github.js";
  import { gitHubToken } from "#lib/settings.svelte.js";
  import { Alert, LinearProgress } from "kosui";
  import type { PageProps } from "./$types.js";

  const { params }: PageProps = $props();

  const repo = $derived(`${params.owner}/${params.name}`);
  const song = $derived(
    fetchSong(repo, params.branch, params.path, gitHubToken.value),
  );
</script>

{#await song}
  <LinearProgress aria-label="Loading" />
{:then published}
  <SongEditor {repo} branch={params.branch} path={params.path} {published} />
{:catch error}
  <Alert color="error" class="m-2">{error.message}</Alert>
{/await}
