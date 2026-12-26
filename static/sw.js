// Copies of the app installed before it was rewritten look for updates here, and
// would otherwise show the old version forever. This takes the old service worker
// out of the way, so the next page they open is the current app.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) =>
  event.waitUntil(self.registration.unregister()),
);
