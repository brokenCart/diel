import { isDatabaseConfigured } from "@/db";
import { getVapidDetails } from "@/lib/push";
import { dispatchDueReminders } from "@/lib/reminder-service";

const CHECK_EVERY_MS = 60_000;

declare global {
  var __dielReminderTimer: ReturnType<typeof setInterval> | undefined;
}

/**
 * Checks for due reminders once a minute inside the Next.js server. Does
 * nothing without Web Push keys or a database, or when turned off in favor of
 * `/api/cron/reminders`.
 */
export function startReminderScheduler() {
  if (
    process.env.REMINDER_SCHEDULER === "off" ||
    !isDatabaseConfigured() ||
    !getVapidDetails()
  ) {
    return;
  }

  let running = false;
  clearInterval(globalThis.__dielReminderTimer);
  globalThis.__dielReminderTimer = setInterval(async () => {
    if (running) return;
    running = true;
    try {
      await dispatchDueReminders();
    } catch (err) {
      console.error("Reminder check failed", err);
    } finally {
      running = false;
    }
  }, CHECK_EVERY_MS);
  globalThis.__dielReminderTimer.unref();
}
