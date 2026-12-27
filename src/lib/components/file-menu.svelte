<script lang="ts">
  import { goto } from "$app/navigation";
  import { currentAccount, isLoggedIn } from "#lib/account.svelte.js";
  import {
    folderAddress,
    isValidName,
    NAME_RULE,
    parentOf,
  } from "#lib/addresses.js";
  import { AccessError, type FolderItem } from "#lib/github.js";
  import { deleteFiles, renameFiles } from "#lib/library.svelte.js";
  import { offerLogin, offerRepositories } from "#lib/offers.js";
  import { EllipsisVertical, Pencil, Trash2 } from "@lucide/svelte";
  import { Button, getDialogs, getToasts, Menu, MenuItem } from "kosui";

  interface Props {
    repo: string;
    branch: string;
    item: FolderItem;
    /** Called when the folder that's listed has changed. */
    onchange: () => void;
  }

  const { repo, branch, item, onchange }: Props = $props();

  const dialogs = getDialogs();
  const toasts = getToasts();

  const isFolder = $derived(item.type === "dir");
  const extension = $derived(
    isFolder ? "" : (/\.md$/i.exec(item.name)?.[0] ?? ""),
  );
  const name = $derived(
    item.name.slice(0, item.name.length - extension.length),
  );

  async function rename(value = name, problem = "") {
    if (!currentAccount()) return offerLogin(toasts);
    const text = await dialogs.prompt({
      title: `Rename ${name}`,
      message: problem || `It's renamed in ${repo} for everyone.`,
      input: { value },
      acceptText: "Rename",
    });
    const newName = text?.trim();
    if (text === undefined || newName === name) return;
    if (!newName || !isValidName(newName)) return rename(text, NAME_RULE);
    await attempt(
      async () => {
        await renameFiles(repo, branch, item.path, newName + extension);
        onchange();
      },
      (message) => rename(text, message),
    );
  }

  async function remove() {
    if (!currentAccount()) return offerLogin(toasts);
    const confirmed = await dialogs.confirm({
      title: `Delete ${name}?`,
      message: `${isFolder ? "Everything in it is" : "It's"} deleted from ${repo} for everyone. Earlier versions stay in its history on GitHub.`,
      acceptText: "Delete",
    });
    if (!confirmed) return;
    const listed = parentOf(item.path);
    await attempt(
      async () => {
        const folder = await deleteFiles(repo, branch, item.path);
        if (folder === listed) onchange();
        else await goto(folderAddress(repo, branch, folder), { replace: true });
      },
      (message) => toasts.show({ message }),
    );
  }

  async function attempt(
    change: () => Promise<void>,
    explain: (problem: string) => unknown,
  ) {
    try {
      await change();
    } catch (error) {
      if (error instanceof AccessError && isLoggedIn()) {
        return offerRepositories(toasts, repo);
      }
      explain((error as Error).message);
    }
  }
</script>

<Menu placement="bottom-end">
  {#snippet trigger(props)}
    <Button
      {...props}
      icon={EllipsisVertical}
      variant="plain"
      aria-label="Change {name}"
    />
  {/snippet}
  <MenuItem onSelect={() => rename()}>
    <Pencil size={20} class="shrink-0" />
    Rename
  </MenuItem>
  <MenuItem onSelect={remove}>
    <Trash2 size={20} class="shrink-0" />
    Delete
  </MenuItem>
</Menu>
