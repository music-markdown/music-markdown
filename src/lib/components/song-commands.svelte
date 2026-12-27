<script lang="ts">
  import { goto } from "$app/navigation";
  import { page } from "$app/state";
  import {
    editorAddress,
    encodePath,
    folderAddress,
    parentOf,
  } from "#lib/addresses.js";
  import { getCommands } from "#lib/commands.svelte.js";
  import { layout, LAYOUT_LABELS, LAYOUTS } from "#lib/settings.svelte.js";
  import {
    COLUMNS,
    DEFAULTS,
    ZOOM,
    type SongPrefs,
  } from "#lib/song-prefs.svelte.js";
  import {
    ArrowLeft,
    BookOpen,
    Columns3,
    ExternalLink,
    Minus,
    Pencil,
    Plus,
    QrCode,
    RotateCcw,
    ScrollText,
    ZoomIn,
    ZoomOut,
  } from "@lucide/svelte";
  import { Action, Shortcut } from "kosui";
  import ShareDialog from "./share-dialog.svelte";

  type Props = {
    repo: string;
    branch: string;
    path: string;
    prefs: SongPrefs;
    onChange: (change: Partial<SongPrefs>) => void;
  };

  const { repo, branch, path, prefs, onChange }: Props = $props();

  const ZOOM_STEP = 0.05;

  let sharing = $state(false);

  getCommands().offer(() => [
    new Action({
      id: "song.edit",
      category: "Song",
      name: "Edit",
      icon: Pencil,
      shortcut: new Shortcut({ key: "e" }),
      callback: () => goto(editorAddress(repo, branch, path)),
    }),
    new Action({
      id: "song.share",
      category: "Song",
      name: "Share",
      icon: QrCode,
      shortcut: new Shortcut({ key: "s" }),
      callback: () => (sharing = true),
    }),
    new Action({
      id: "song.github",
      category: "Song",
      name: "Show on GitHub",
      icon: ExternalLink,
      callback: () =>
        window.open(
          `https://github.com/${repo}/blob/${encodePath(branch)}/${encodePath(path)}`,
          "_blank",
          "noopener",
        ),
    }),
    new Action({
      id: "song.back",
      category: "Song",
      name: "Back to song list",
      icon: ArrowLeft,
      shortcut: new Shortcut({ key: "u" }),
      callback: () => goto(folderAddress(repo, branch, parentOf(path))),
    }),
    new Action({
      id: "transpose.down",
      category: "Transpose",
      name: "Transpose down",
      icon: Minus,
      shortcut: new Shortcut({ key: "[" }),
      callback: () => onChange({ transpose: prefs.transpose - 1 }),
    }),
    new Action({
      id: "transpose.up",
      category: "Transpose",
      name: "Transpose up",
      icon: Plus,
      shortcut: new Shortcut({ key: "]" }),
      callback: () => onChange({ transpose: prefs.transpose + 1 }),
    }),
    new Action({
      id: "transpose.reset",
      category: "Transpose",
      name: "Reset transpose",
      icon: RotateCcw,
      shortcut: new Shortcut({ key: "\\" }),
      callback: () => onChange({ transpose: DEFAULTS.transpose }),
    }),
    new Action({
      id: "zoom.out",
      category: "Zoom",
      name: "Zoom out",
      icon: ZoomOut,
      shortcut: new Shortcut({ key: "-" }),
      callback: () => zoomBy(-ZOOM_STEP),
    }),
    new Action({
      id: "zoom.in",
      category: "Zoom",
      name: "Zoom in",
      icon: ZoomIn,
      shortcut: new Shortcut({ key: "=" }),
      callback: () => zoomBy(ZOOM_STEP),
    }),
    new Action({
      id: "zoom.reset",
      category: "Zoom",
      name: "Reset zoom",
      icon: RotateCcw,
      shortcut: new Shortcut({ key: "0" }),
      callback: () => onChange({ zoom: DEFAULTS.zoom }),
    }),
    ...LAYOUTS.map(
      (name) =>
        new Action({
          id: `layout.${name}`,
          category: "Layout",
          name: LAYOUT_LABELS[name],
          icon: name === "scroll" ? ScrollText : BookOpen,
          selected: () => layout.value === name,
          callback: () => (layout.value = name),
        }),
    ),
    ...(layout.value === "scroll" ? COLUMNS : []).map(
      (columns) =>
        new Action({
          id: `columns.${columns}`,
          category: "Columns",
          name: columns === 1 ? "1 column" : `${columns} columns`,
          icon: Columns3,
          shortcut: new Shortcut({ key: `${columns}` }),
          selected: () => prefs.columns === columns,
          callback: () => onChange({ columns }),
        }),
    ),
  ]);

  function zoomBy(step: number) {
    const zoom = Math.min(ZOOM.max, Math.max(ZOOM.min, prefs.zoom + step));
    onChange({ zoom });
  }
</script>

<ShareDialog url={page.url.href} bind:open={sharing} />
