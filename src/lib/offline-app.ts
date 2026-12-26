import { dev } from "$app/env";

/**
 * Keeps the app on the device, so it opens offline, and offers each new version
 * once it has downloaded. One that's turned down starts when every tab has closed.
 */
export async function keepOnDevice(confirmUpdate: () => Promise<boolean>) {
  if (dev || !("serviceWorker" in navigator)) return;

  const registration = await navigator.serviceWorker.register(
    "/service-worker.js",
    { type: "module" },
  );
  const offer = async (update: ServiceWorker) => {
    if (!(await confirmUpdate())) return;
    navigator.serviceWorker.addEventListener("controllerchange", () =>
      location.reload(),
    );
    update.postMessage("update");
  };

  if (registration.waiting) offer(registration.waiting);
  registration.addEventListener("updatefound", () => {
    const installing = registration.installing!;
    installing.addEventListener("statechange", () => {
      // Without a controller, this is the first version, not an update.
      if (
        installing.state === "installed" &&
        navigator.serviceWorker.controller
      )
        offer(installing);
    });
  });
  // The app can stay open for days, so it looks for updates when it's shown.
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible")
      registration.update().catch(() => {});
  });
}
