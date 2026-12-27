import { beforeNavigate } from "$app/navigation";
import { dev } from "$app/env";

/**
 * Keeps the app on the device, so it opens offline. Each new version takes over
 * once it has downloaded, and an open page moves to it at the next navigation.
 */
export function keepOnDevice() {
  if (dev || !("serviceWorker" in navigator)) return;
  const { serviceWorker } = navigator;

  // Without a controller, the first to take over is the first version, not an
  // update.
  let current = serviceWorker.controller;
  let updated = false;
  serviceWorker.addEventListener("controllerchange", () => {
    updated ||= current !== null;
    current = serviceWorker.controller;
  });
  // The previous version's files are gone, so this page can't load more of them.
  beforeNavigate(({ from, to, willUnload }) => {
    if (!updated || willUnload || !to) return;
    // Transposing only changes the query, and shouldn't interrupt the song.
    if (to.url.pathname !== from?.url.pathname) location.href = to.url.href;
  });

  register();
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
