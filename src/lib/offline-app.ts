import { beforeNavigate } from "$app/navigation";
import { dev } from "$app/env";
import type { Toasts } from "kosui";

const UPDATED = "updated";

/**
 * Keeps the app on the device, so it opens offline. Each new version takes over
 * once it has downloaded, and an open page reloads to move to it. If that's
 * cancelled, the page moves at the next navigation.
 */
export function keepOnDevice(toasts: Toasts) {
  if (dev || !("serviceWorker" in navigator)) return;
  const { serviceWorker } = navigator;

  if (sessionStorage.getItem(UPDATED)) {
    sessionStorage.removeItem(UPDATED);
    toasts.show({ message: "Music Markdown was updated" });
  }

  // Without a controller, the first to take over is the first version, not an
  // update.
  let current = serviceWorker.controller;
  let updated = false;
  serviceWorker.addEventListener("controllerchange", async () => {
    updated ||= current !== null;
    current = serviceWorker.controller;
    if (updated && !(await cancelsUpdate(toasts))) moveTo(location.href);
  });
  // The previous version's files are gone, so this page can't load more of them.
  beforeNavigate(({ from, to, willUnload }) => {
    if (!updated || willUnload || !to) return;
    // Transposing only changes the query, and shouldn't interrupt the song.
    if (to.url.pathname !== from?.url.pathname) moveTo(to.url.href);
  });

  register();
}

async function cancelsUpdate(toasts: Toasts) {
  const answer = await toasts.show({
    message: "Updating Music Markdown",
    action: "Cancel",
  });
  return answer !== undefined;
}

function moveTo(address: string) {
  sessionStorage.setItem(UPDATED, "true");
  if (address === location.href) location.reload();
  else location.href = address;
}

async function register() {
  const registration = await navigator.serviceWorker.register(
    "/service-worker.js",
    { type: "module" },
  );
  // The app can stay open for days, so it looks for updates when it's shown.
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible")
      registration.update().catch(() => {});
  });
}
