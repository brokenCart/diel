/** Shared by the page and the service worker. */

export const PAGES_CACHE = "diel-pages";
export const OUTBOX_SYNC_TAG = "diel-outbox";

export const APP_ROUTES = [
  "/",
  "/water",
  "/food",
  "/exercise",
  "/sleep",
  "/trends",
  "/settings",
];

export type WorkerMessage = { type: "cache-pages"; userId: string };

/**
 * The service worker, or null where it cannot run: over plain http, in private
 * windows, and in development, where cached scripts would hide code changes.
 */
export async function registerServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) {
    return null;
  }
  try {
    await navigator.serviceWorker.register("/serwist/sw.js", { scope: "/" });
    return await navigator.serviceWorker.ready;
  } catch {
    return null;
  }
}

export async function cachePagesOffline(userId: string): Promise<void> {
  const registration = await registerServiceWorker();
  const message: WorkerMessage = { type: "cache-pages", userId };
  registration?.active?.postMessage(message);
}

/** Asks the browser to finish syncing even if the app is closed. Chrome only. */
export async function requestBackgroundSync(): Promise<void> {
  const registration = await registerServiceWorker();
  if (!registration || !("sync" in registration)) return;
  await registration.sync.register(OUTBOX_SYNC_TAG).catch(() => undefined);
}

// ---------------------------------------------------------------------------
// Push
// ---------------------------------------------------------------------------

/** `needs-install`: iPhone and iPad only allow notifications for installed apps. */
export type PushSupport = "on" | "off" | "blocked" | "unsupported" | "needs-install";

function isIosBrowserTab(): boolean {
  const isIos =
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  return isIos && !window.matchMedia("(display-mode: standalone)").matches;
}

export async function getPushSupport(): Promise<PushSupport> {
  if (!("PushManager" in window) || !("Notification" in window)) {
    return isIosBrowserTab() ? "needs-install" : "unsupported";
  }
  const registration = await registerServiceWorker();
  if (!registration) return "unsupported";
  if (Notification.permission === "denied") return "blocked";
  // Firefox rejects when it cannot reach its push service. Reminders still load.
  const subscription = await registration.pushManager.getSubscription().catch(() => null);
  return subscription && Notification.permission === "granted" ? "on" : "off";
}

/** Asks for permission. Null when the user says no. */
export async function subscribeToPush(
  publicKey: string
): Promise<PushSubscriptionJSON | null> {
  if ((await Notification.requestPermission()) !== "granted") return null;
  const registration = await registerServiceWorker();
  if (!registration) return null;
  // A subscription made with an older server key would never receive anything.
  await (await registration.pushManager.getSubscription())?.unsubscribe();
  const subscription = await registration.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: publicKey,
  });
  return subscription.toJSON();
}

/** Returns the endpoint that stopped working, if this browser had one. */
export async function unsubscribeFromPush(): Promise<string | null> {
  if (!("serviceWorker" in navigator)) return null;
  const registration = await navigator.serviceWorker.getRegistration("/");
  const subscription = await registration?.pushManager?.getSubscription();
  if (!subscription) return null;
  await subscription.unsubscribe();
  return subscription.endpoint;
}
