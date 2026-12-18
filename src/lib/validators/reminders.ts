import { z } from "zod";
import { REMINDER_SLOTS } from "@/lib/health/reminders";

const timeSchema = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Time must be HH:MM");

export const updateReminderSchema = z.object({
  slot: z.enum(REMINDER_SLOTS),
  enabled: z.boolean().optional(),
  timeOfDay: timeSchema.optional(),
  intervalMinutes: z.number().int().min(30).max(720).optional(),
  quietHoursStart: timeSchema.optional(),
  quietHoursEnd: timeSchema.optional(),
});

/** Hosts run by browser vendors. `.` in front also allows subdomains. */
const PUSH_HOSTS = [
  "fcm.googleapis.com",
  ".push.services.mozilla.com",
  ".notify.windows.com",
  ".push.apple.com",
];

/**
 * The server sends requests to this URL, so only real push services are
 * allowed. Anything else could point the server at an internal address.
 */
export function isPushEndpoint(value: string): boolean {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  if (url.protocol !== "https:" || url.port || url.username || url.password) {
    return false;
  }
  return PUSH_HOSTS.some((host) =>
    host.startsWith(".") ? url.hostname.endsWith(host) : url.hostname === host
  );
}

const base64Url = z.string().regex(/^[A-Za-z0-9_-]+={0,2}$/);

export const createPushSubscriptionSchema = z.object({
  endpoint: z.string().max(2000).refine(isPushEndpoint, "Unknown push service"),
  keys: z.object({
    p256dh: base64Url.min(80).max(120),
    auth: base64Url.min(16).max(40),
  }),
});

export const deletePushSubscriptionSchema = z.object({
  endpoint: z.string().min(1).max(2000),
});
