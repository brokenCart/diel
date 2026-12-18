import { deleteOfflineData } from "./db";
import { PAGES_CACHE, unsubscribeFromPush } from "./service-worker";

/** Removes a user's data, cached pages, and reminders from this browser. */
export async function clearDevice(userId: string): Promise<void> {
  await Promise.allSettled([
    deleteOfflineData(userId),
    "caches" in window ? caches.delete(PAGES_CACHE) : undefined,
    // The push service then refuses the endpoint, and the server forgets it.
    unsubscribeFromPush(),
  ]);
}
