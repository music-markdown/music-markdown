export function repoAddress(repo: string) {
  return `/repos/${repo}`;
}

export function folderAddress(repo: string, branch: string, path = "") {
  return address(repo, "browser", branch, path);
}

export function songAddress(repo: string, branch: string, path: string) {
  return address(repo, "viewer", branch, path);
}

export function editorAddress(repo: string, branch: string, path: string) {
  return address(repo, "editor", branch, path);
}

/** The folder holding a file or folder, which is "" at the top. */
export function parentOf(path: string) {
  return path.split("/").slice(0, -1).join("/");
}

/** A song's name, from its file's. */
export function songName(path: string) {
  return path.split("/").at(-1)!.replace(/\.md$/i, "");
}

export function pathIn(folder: string, name: string) {
  return folder ? `${folder}/${name}` : name;
}

/** Whether a path is a file or folder, or is somewhere in it. */
export function isWithin(path: string, folder: string) {
  return path === folder || path.startsWith(`${folder}/`);
}

export const NAME_RULE =
  "A name can't be empty, only dots, or contain any of < > : \" / \\ | ? *";

export function isValidName(name: string) {
  return /^(?!\.+$)[^<>:"/\\|?*]+$/.test(name);
}

/** Escapes a path's names but not the slashes between them. */
export function encodePath(path: string) {
  return path.split("/").map(encodeURIComponent).join("/");
}

function address(repo: string, view: string, branch: string, path: string) {
  const parts = [repoAddress(repo), view, encodeURIComponent(branch)];
  return [...parts, ...(path ? [encodePath(path)] : [])].join("/");
}
