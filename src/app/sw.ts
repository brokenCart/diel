/// <reference lib="webworker" />
import { Serwist, type PrecacheEntry, type SerwistGlobalConfig } from "serwist";
import { DielDatabase, listOfflineUserIds } from "@/lib/offline/db";
import {
  APP_ROUTES,
  OUTBOX_SYNC_TAG,
  PAGES_CACHE,
  type WorkerMessage,
} from "@/lib/offline/service-worker";
import { syncDatabase } from "@/lib/offline/sync";
import type { PushMessage } from "@/lib/push";

declare global {
  interface WorkerGlobalScope extends SerwistGlobalConfig {
    __SW_MANIFEST: (PrecacheEntry | string)[] | undefined;
  }
}

declare const self: ServiceWorkerGlobalScope;

const PAGE_TIMEOUT_MS = 4000;
/** Not a real page. Records whose pages are cached. */
const OWNER_KEY = "/__cache-owner";

function isCacheablePage(response: Response): boolean {
  return response.status === 200 && response.type === "basic" && !response.redirected;
}

/** Network first. Signed-in pages are the same shell every time; data comes from IndexedDB. */
async function servePage(request: Request, event: ExtendableEvent): Promise<Response> {
  const { pathname } = new URL(request.url);
  const cache = await caches.open(PAGES_CACHE);
  const cached = await cache.match(pathname, { ignoreVary: true });

  const network = fetch(request).then((response) => {
    if (response.status >= 500 && cached) throw new Error("Server error");
    if (response.redirected && new URL(response.url).pathname === "/login") {
      event.waitUntil(caches.delete(PAGES_CACHE));
    } else if (APP_ROUTES.includes(pathname) && isCacheablePage(response)) {
      event.waitUntil(cache.put(pathname, response.clone()));
    }
    return response;
  });

  if (!cached) {
    return network.catch(
      async () => (await serwist.matchPrecache("/offline")) ?? Response.error()
    );
  }
  const timeout = new Promise<Response>((resolve) =>
    setTimeout(() => resolve(cached), PAGE_TIMEOUT_MS)
  );
  return Promise.race([network.catch(() => cached), timeout]);
}

/** Caches every app page, so one online visit makes all of them work offline. */
async function cachePages({ replace }: { replace: boolean }): Promise<void> {
  const cache = await caches.open(PAGES_CACHE);
  if (replace) {
    await Promise.all(
      APP_ROUTES.map((route) => cache.delete(route, { ignoreVary: true }))
    );
  }
  await Promise.allSettled(
    APP_ROUTES.map(async (route) => {
      if (!replace && (await cache.match(route, { ignoreVary: true }))) return;
      const response = await fetch(route, { redirect: "manual", cache: "no-store" });
      if (isCacheablePage(response)) await cache.put(route, response);
    })
  );
}

async function cachePagesFor(userId: string): Promise<void> {
  const cache = await caches.open(PAGES_CACHE);
  const owner = await (await cache.match(OWNER_KEY))?.text();
  if (owner !== userId) {
    await cache.delete(OWNER_KEY);
    await Promise.all(
      APP_ROUTES.map((route) => cache.delete(route, { ignoreVary: true }))
    );
    await cache.put(OWNER_KEY, new Response(userId));
  }
  // Any route that fails to fetch stays absent rather than serving the previous account's shell.
  await cachePages({ replace: false });
}

async function syncOutboxes(): Promise<void> {
  let retry = false;
  for (const userId of await listOfflineUserIds()) {
    const db = new DielDatabase(userId);
    try {
      if ((await db.outbox.count()) === 0) continue;
      const { failure } = await syncDatabase(db);
      if (failure && failure !== "signed-out") retry = true;
    } finally {
      db.close();
    }
  }
  // A rejected Background Sync event makes the browser try again later.
  if (retry) throw new Error("Sync incomplete");
}

async function openPage(path: string): Promise<void> {
  const url = new URL(path, self.location.origin).href;
  const windows = await self.clients.matchAll({ type: "window" });
  const client = windows[0];
  if (!client) {
    await self.clients.openWindow(url);
    return;
  }
  await client.focus();
  if (client.url !== url) await client.navigate(url);
}

const serwist = new Serwist({
  precacheEntries: self.__SW_MANIFEST,
  precacheOptions: { cleanupOutdatedCaches: true },
  skipWaiting: true,
  clientsClaim: true,
  disableDevLogs: true,
  runtimeCaching: [
    {
      matcher: ({ request, sameOrigin, url }) =>
        sameOrigin && request.mode === "navigate" && !url.pathname.startsWith("/api/"),
      handler: ({ request, event }) => servePage(request, event),
    },
  ],
});

self.addEventListener("activate", (event) => {
  // Pages cached by an older build point at scripts this build no longer has.
  event.waitUntil(
    caches.has(PAGES_CACHE).then((used) => (used ? cachePages({ replace: true }) : undefined))
  );
});

self.addEventListener("message", (event) => {
  const message = event.data as WorkerMessage | undefined;
  if (message?.type === "cache-pages") event.waitUntil(cachePagesFor(message.userId));
});

self.addEventListener("sync", (event) => {
  if (event.tag === OUTBOX_SYNC_TAG) event.waitUntil(syncOutboxes());
});

self.addEventListener("push", (event) => {
  let message: PushMessage;
  try {
    message = event.data?.json() as PushMessage;
  } catch {
    return;
  }
  if (!message?.title) return;
  event.waitUntil(
    self.registration.showNotification(message.title, {
      body: message.body,
      tag: message.tag,
      icon: "/icons/icon-192.png",
      badge: "/icons/badge-96.png",
      data: { url: message.url },
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const { url } = (event.notification.data ?? {}) as { url?: string };
  event.waitUntil(openPage(url ?? "/"));
});

serwist.addEventListeners();
