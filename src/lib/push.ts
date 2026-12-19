import { and, eq } from "drizzle-orm";
import { sendNotification, WebPushError } from "web-push";
import { db } from "@/db";
import { pushSubscriptions } from "@/db/schema";
import { REMINDER_GRACE_MINUTES } from "@/lib/health/reminders";

export interface PushMessage {
  title: string;
  body: string;
  /** Page opened by a tap. */
  url: string;
  /** A newer message with the same tag replaces the older one. */
  tag: string;
}

interface VapidDetails {
  subject: string;
  publicKey: string;
  privateKey: string;
}

/** Web Push keys, or null when reminders are not set up on this server. */
export function getVapidDetails(): VapidDetails | null {
  const publicKey = process.env.VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  const subject = process.env.VAPID_SUBJECT;
  return publicKey && privateKey && subject ? { publicKey, privateKey, subject } : null;
}

/** Sends to every device of a user and returns how many accepted it. */
export async function sendPushToUser(
  userId: string,
  message: PushMessage
): Promise<number> {
  const vapidDetails = getVapidDetails();
  if (!vapidDetails) return 0;

  const subscriptions = await db
    .select()
    .from(pushSubscriptions)
    .where(eq(pushSubscriptions.userId, userId));

  const sent = await Promise.all(
    subscriptions.map(async ({ id, endpoint, p256dh, auth }) => {
      try {
        await sendNotification(
          { endpoint, keys: { p256dh, auth } },
          JSON.stringify(message),
          { vapidDetails, TTL: REMINDER_GRACE_MINUTES * 60, topic: message.tag, timeout: 10_000 }
        );
        return true;
      } catch (err) {
        const status = err instanceof WebPushError ? err.statusCode : undefined;
        if (status === 404 || status === 410) {
          // The browser dropped this subscription and it will never work again.
          await db
            .delete(pushSubscriptions)
            .where(
              and(eq(pushSubscriptions.id, id), eq(pushSubscriptions.userId, userId))
            );
        } else {
          console.error("Push failed", status ?? err);
        }
        return false;
      }
    })
  );
  return sent.filter(Boolean).length;
}
