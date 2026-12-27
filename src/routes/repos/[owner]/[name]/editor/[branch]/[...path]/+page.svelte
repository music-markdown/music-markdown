<script lang="ts">
  import SongEditor from "#lib/components/song-editor.svelte";
  import { SongSource } from "#lib/song-source.svelte.js";
  import { Alert, LinearProgress } from "kosui";
  import type { PageProps } from "./$types.js";

  const { params }: PageProps = $props();

  const repo = $derived(`${params.owner}/${params.name}`);
  const source = new SongSource(() => ({ ...params, repo }));
</script>

{#if source.file}
  <SongEditor
    {repo}
    branch={params.branch}
    path={params.path}
    published={source.file}
  />
{:else if source.error}
  <Alert color="error" class="m-2">{source.error}</Alert>
{:else}
  <LinearProgress aria-label="Loading" />
{/if}
