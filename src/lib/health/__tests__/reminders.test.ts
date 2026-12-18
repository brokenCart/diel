import { describe, expect, it } from "vitest";
import {
  getDueOccurrence,
  getLatestOccurrence,
  getLocalClock,
  REMINDERS,
  type LocalClock,
} from "@/lib/health/reminders";
import {
  createPushSubscriptionSchema,
  isPushEndpoint,
  updateReminderSchema,
} from "@/lib/validators/reminders";

const at = (time: string, date = "2026-12-18"): LocalClock => {
  const [hours, minutes] = time.split(":").map(Number);
  return { date, minutes: hours * 60 + minutes, tzOffsetMinutes: 0 };
};
const daily = (timeOfDay: string) => ({
  timeOfDay,
  intervalMinutes: null,
  quietHoursStart: null,
  quietHoursEnd: null,
});
const water = REMINDERS.water.defaults; // Every 2 hours, 08:00 to 21:00.

describe("getLocalClock", () => {
  it("converts to the user's date, minutes, and offset", () => {
    expect(getLocalClock(new Date("2026-12-18T20:00:30Z"), "Asia/Kolkata")).toEqual({
      date: "2026-12-19",
      minutes: 90,
      tzOffsetMinutes: -330,
    });
    expect(getLocalClock(new Date("2026-12-18T05:00:00Z"), "America/New_York")).toEqual({
      date: "2026-12-18",
      minutes: 0,
      tzOffsetMinutes: 300,
    });
  });

  it("uses UTC for an unknown timezone", () => {
    expect(getLocalClock(new Date("2026-12-18T05:00:00Z"), "Nope/Zone").minutes).toBe(300);
  });
});

describe("daily reminders", () => {
  it("is due from its time until the grace period ends", () => {
    expect(getDueOccurrence(daily("08:30"), at("08:29"), null)).toBeNull();
    expect(getDueOccurrence(daily("08:30"), at("08:30"), null)).toBe("2026-12-18");
    expect(getDueOccurrence(daily("08:30"), at("08:45"), null)).toBe("2026-12-18");
    expect(getDueOccurrence(daily("08:30"), at("08:46"), null)).toBeNull();
  });

  it("is sent once per day", () => {
    expect(getDueOccurrence(daily("08:30"), at("08:31"), "2026-12-18")).toBeNull();
    expect(getDueOccurrence(daily("08:30"), at("08:31"), "2026-12-17")).toBe("2026-12-18");
  });

  it("keeps the same occurrence across midnight", () => {
    expect(getDueOccurrence(daily("23:55"), at("00:05", "2026-12-19"), null)).toBe(
      "2026-12-18"
    );
  });
});

describe("repeating reminders", () => {
  it("counts from the end of quiet hours", () => {
    expect(getDueOccurrence(water, at("08:00"), null)).toBeNull();
    expect(getDueOccurrence(water, at("10:00"), null)).toBe("2026-12-18#1");
    expect(getDueOccurrence(water, at("12:05"), "2026-12-18#1")).toBe("2026-12-18#2");
    expect(getDueOccurrence(water, at("11:00"), null)).toBeNull();
  });

  it("stays silent in quiet hours", () => {
    expect(getDueOccurrence(water, at("20:00"), null)).toBe("2026-12-18#6");
    for (const time of ["21:00", "22:00", "00:00", "02:00", "06:00"]) {
      expect(getLatestOccurrence(water, at(time))).toBeNull();
    }
  });

  it("supports active hours that cross midnight", () => {
    const night = { ...water, quietHoursStart: "04:00", quietHoursEnd: "20:00" };
    expect(getDueOccurrence(night, at("02:00", "2026-12-19"), null)).toBe("2026-12-18#3");
    expect(getDueOccurrence(night, at("12:00"), null)).toBeNull();
  });
});

describe("reminder validators", () => {
  it("accepts 24-hour times only", () => {
    const ok = (timeOfDay: string) =>
      updateReminderSchema.safeParse({ slot: "lunch", timeOfDay }).success;
    expect(ok("23:59")).toBe(true);
    expect(ok("24:00")).toBe(false);
    expect(ok("8:30")).toBe(false);
  });

  it("only accepts endpoints of real push services", () => {
    expect(isPushEndpoint("https://fcm.googleapis.com/fcm/send/abc")).toBe(true);
    expect(isPushEndpoint("https://updates.push.services.mozilla.com/wpush/v2/x")).toBe(true);
    expect(isPushEndpoint("https://web.push.apple.com/x")).toBe(true);
    for (const bad of [
      "http://fcm.googleapis.com/x",
      "https://localhost/x",
      "https://169.254.169.254/latest",
      "https://evilpush.apple.com.attacker.test/x",
      "https://fcm.googleapis.com.attacker.test/x",
      "https://fcm.googleapis.com:8443/x",
      "https://user@fcm.googleapis.com/x",
      "nope",
    ]) {
      expect(isPushEndpoint(bad), bad).toBe(false);
    }
    expect(
      createPushSubscriptionSchema.safeParse({
        endpoint: "https://fcm.googleapis.com/fcm/send/abc",
        keys: { p256dh: "B".repeat(87), auth: "a".repeat(22) },
      }).success
    ).toBe(true);
  });
});
