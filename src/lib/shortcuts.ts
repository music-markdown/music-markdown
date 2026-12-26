import { useEffect, useRef } from "react";
import { useRouteMatch } from "react-router-dom";
import { MAX_COLUMNS, REPO_REGEX } from "./constants";

export interface Shortcut {
  keys: string[];
  description: string;
}

export interface ShortcutGroup {
  name: string;
  shortcuts: Shortcut[];
}

// The single list of viewer shortcuts. The keyboard shortcuts dialog renders
// it, so keep it in sync with the bindings registered by each component.
export const VIEWER_SHORTCUTS: ShortcutGroup[] = [
  {
    name: "General",
    shortcuts: [
      { keys: ["?"], description: "Show keyboard shortcuts" },
      { keys: ["/"], description: "Jump to a song" },
      { keys: ["m"], description: "Open or close the menu" },
    ],
  },
  {
    name: "Song",
    shortcuts: [
      { keys: ["["], description: "Transpose down" },
      { keys: ["]"], description: "Transpose up" },
      { keys: ["\\"], description: "Reset transpose" },
      { keys: ["-"], description: "Zoom out" },
      { keys: ["="], description: "Zoom in" },
      { keys: ["0"], description: "Reset zoom" },
      { keys: ["1", `${MAX_COLUMNS}`], description: "Set number of columns" },
    ],
  },
  {
    name: "Actions",
    shortcuts: [
      { keys: ["y"], description: "Show or hide the YouTube player" },
      { keys: ["e"], description: "Edit song" },
      { keys: ["u"], description: "Back to song list" },
      { keys: ["s"], description: "Share song (QR code)" },
    ],
  },
];

function isTypingTarget(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) {
    return false;
  }
  return (
    target.isContentEditable ||
    ["INPUT", "SELECT", "TEXTAREA"].includes(target.tagName)
  );
}

export type ShortcutBindings = Record<string, () => void>;

// Calls bindings[event.key] for single-key presses anywhere on the page.
// Presses with Ctrl, Cmd or Alt, and presses while typing in a text field, are
// left to the browser. A handled key's default action is prevented, so "/"
// doesn't open Firefox's quick find.
export function useKeyboardShortcuts(
  bindings: ShortcutBindings,
  enabled = true,
) {
  const bindingsRef = useRef(bindings);
  useEffect(() => {
    bindingsRef.current = bindings;
  });

  useEffect(() => {
    if (!enabled) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (
        event.defaultPrevented ||
        event.ctrlKey ||
        event.metaKey ||
        event.altKey ||
        isTypingTarget(event.target)
      ) {
        return;
      }
      const handler = bindingsRef.current[event.key];
      if (!handler) {
        return;
      }
      event.preventDefault();
      handler();
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [enabled]);
}

export function useIsViewer() {
  return Boolean(useRouteMatch(`${REPO_REGEX}/viewer/:branch/:path+`));
}
