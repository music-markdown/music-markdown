import { version } from "$app/env";
import { assets, immutable } from "$app/manifest";
import { self } from "$app/service-worker";
import { SONGS } from "#lib/saved-songs.js";

const CACHE = `app-${version}`;
/** Every page is the same single-page app. */
const SHELL = "/";
const FILES = [
  SHELL,
  ...[...immutable, ...assets].map(({ path }) => `/${path}`),
];

self.addEventListener("install", (event) => {
  // Hosting lets browsers reuse files for a while, which could pair the
  // previous version's page with this version's code.
  const requests = FILES.map(
    (file) => new Request(file, { cache: "no-cache" }),
  );
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(requests)));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys()) {
        if (key !== CACHE && !key.startsWith(SONGS)) await caches.delete(key);
      }
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("message", (event) => {
  if (event.data === "update") self.skipWaiting();
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== location.origin) return;
  if (url.pathname.startsWith("/auth/")) return;

  const key = request.mode === "navigate" ? SHELL : url.pathname;
  event.respondWith(
    caches
      .match(key, { cacheName: CACHE })
      .then((cached) => cached ?? fetch(request)),
  );
});
