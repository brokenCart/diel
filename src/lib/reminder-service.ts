import { and, eq, exists, isNull, ne, or } from "drizzle-orm";
import { db } from "@/db";
import { pushSubscriptions, reminderSchedules, userPreferences } from "@/db/schema";
import { getDashboardData } from "@/lib/dashboard-service";
import {
  getDueOccurrence,
  getLatestOccurrence,
  getLocalClock,
  REMINDERS,
  REMINDER_SLOTS,
  type LocalClock,
  type ReminderSlot,
} from "@/lib/health/reminders";
import { formatDuration, formatVolume, type UnitSystem } from "@/lib/health/units";
import { sendPushToUser, type PushMessage } from "@/lib/push";
import type { ReminderDto } from "@/lib/types";
import { ensureUserPreferences } from "@/lib/user-defaults";
import type { updateReminderSchema } from "@/lib/validators/reminders";
import type { z } from "zod";

const SEND_CONCURRENCY = 10;

type ScheduleRow = typeof reminderSchedules.$inferSelect;

function toDto(slot: ReminderSlot, row: ScheduleRow | undefined): ReminderDto {
  const { timeOfDay, intervalMinutes, quietHoursStart, quietHoursEnd } =
    row ?? REMINDERS[slot].defaults;
  return {
    slot,
    enabled: row?.enabled ?? false,
    timeOfDay,
    intervalMinutes,
    quietHoursStart,
    quietHoursEnd,
  };
}

/** Every reminder slot. Ones the user never changed are off, with default times. */
export async function getReminders(userId: string): Promise<ReminderDto[]> {
  const rows = await db
    .select()
    .from(reminderSchedules)
    .where(eq(reminderSchedules.userId, userId));
  return REMINDER_SLOTS.map((slot) =>
    toDto(slot, rows.find((row) => row.slot === slot))
  );
}

export async function updateReminder(
  userId: string,
  { slot, ...patch }: z.output<typeof updateReminderSchema>
): Promise<ReminderDto> {
  const [existing] = await db
    .select()
    .from(reminderSchedules)
    .where(and(eq(reminderSchedules.userId, userId), eq(reminderSchedules.slot, slot)))
    .limit(1);

  const { domain, defaults } = REMINDERS[slot];
  const current = toDto(slot, existing);
  const timing = {
    timeOfDay: defaults.timeOfDay ? (patch.timeOfDay ?? current.timeOfDay) : null,
    intervalMinutes: defaults.intervalMinutes
      ? (patch.intervalMinutes ?? current.intervalMinutes)
      : null,
    quietHoursStart: defaults.intervalMinutes
      ? (patch.quietHoursStart ?? current.quietHoursStart)
      : null,
    quietHoursEnd: defaults.intervalMinutes
      ? (patch.quietHoursEnd ?? current.quietHoursEnd)
      : null,
  };

  // A time that has just passed starts tomorrow instead of sending right away.
  const timingChanged =
    timing.timeOfDay !== current.timeOfDay ||
    timing.intervalMinutes !== current.intervalMinutes ||
    timing.quietHoursStart !== current.quietHoursStart ||
    timing.quietHoursEnd !== current.quietHoursEnd;
  const prefs = await ensureUserPreferences(userId);
  const latest = getLatestOccurrence(timing, getLocalClock(new Date(), prefs.timezone));
  const lastOccurrence =
    latest && latest.minutesLate > 0
      ? latest.key
      : timingChanged
        ? null
        : (existing?.lastOccurrence ?? null);
  const now = new Date();
  const values = {
    ...timing,
    domain,
    enabled: patch.enabled ?? current.enabled,
    lastOccurrence,
    updatedAt: now,
  };

  const [saved] = await db
    .insert(reminderSchedules)
    .values({ userId, slot, ...values })
    .onConflictDoUpdate({
      target: [reminderSchedules.userId, reminderSchedules.slot],
      set: values,
    })
    .returning();
  return toDto(slot, saved);
}

/** The notification for a slot, or null when the user has already done it today. */
async function buildMessage(
  userId: string,
  slot: ReminderSlot,
  clock: LocalClock
): Promise<PushMessage | null> {
  const { label, domain } = REMINDERS[slot];
  const { summary, preferences } = await getDashboardData(
    userId,
    clock.date,
    clock.tzOffsetMinutes
  );
  const message = { title: label, url: `/${domain}`, tag: slot };
  const unitSystem = preferences.unitSystem as UnitSystem;

  switch (slot) {
    case "water": {
      const { effectiveMl, effectiveGoalMl } = summary.water;
      if (effectiveMl >= effectiveGoalMl) return null;
      return {
        ...message,
        body: `${formatVolume(effectiveMl, unitSystem)} of ${formatVolume(effectiveGoalMl, unitSystem)} today`,
      };
    }
    case "workout":
      if (summary.exercise.sessionCount > 0) return null;
      return { ...message, body: `Goal: ${summary.exercise.goalMinutes} min` };
    case "bedtime":
      return {
        ...message,
        body: `Sleep goal: ${formatDuration(summary.sleep.goalMinutes)}`,
      };
    default:
      if (summary.food.logs.some((log) => log.mealType === slot)) return null;
      return { ...message, body: "Not logged yet" };
  }
}

/**
 * Sends every reminder due now. Each occurrence is claimed in the database
 * first, so overlapping runs or several servers never send it twice.
 */
export async function dispatchDueReminders(
  now = new Date()
): Promise<{ due: number; sent: number }> {
  const rows = await db
    .select({ schedule: reminderSchedules, timezone: userPreferences.timezone })
    .from(reminderSchedules)
    .innerJoin(userPreferences, eq(userPreferences.userId, reminderSchedules.userId))
    .where(
      and(
        eq(reminderSchedules.enabled, true),
        exists(
          db
            .select({ id: pushSubscriptions.id })
            .from(pushSubscriptions)
            .where(eq(pushSubscriptions.userId, reminderSchedules.userId))
        )
      )
    );

  const due = rows.flatMap(({ schedule, timezone }) => {
    const clock = getLocalClock(now, timezone);
    const key = getDueOccurrence(schedule, clock, schedule.lastOccurrence);
    return key ? [{ schedule, clock, key }] : [];
  });

  async function send({ schedule, clock, key }: (typeof due)[number]): Promise<number> {
    const [claimed] = await db
      .update(reminderSchedules)
      .set({ lastOccurrence: key, updatedAt: now })
      .where(
        and(
          eq(reminderSchedules.id, schedule.id),
          eq(reminderSchedules.enabled, true),
          or(
            isNull(reminderSchedules.lastOccurrence),
            ne(reminderSchedules.lastOccurrence, key)
          )
        )
      )
      .returning({ id: reminderSchedules.id });
    if (!claimed) return 0;
    const message = await buildMessage(
      schedule.userId,
      schedule.slot as ReminderSlot,
      clock
    );
    return message ? sendPushToUser(schedule.userId, message) : 0;
  }

  let sent = 0;
  for (let i = 0; i < due.length; i += SEND_CONCURRENCY) {
    const results = await Promise.allSettled(
      due.slice(i, i + SEND_CONCURRENCY).map(send)
    );
    for (const result of results) {
      if (result.status === "fulfilled") sent += result.value;
      else console.error("Reminder failed", result.reason);
    }
  }
  return { due: due.length, sent };
}
