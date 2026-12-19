import { and, asc, desc, eq, isNull } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import {
  aiInsights,
  exerciseLibrary,
  exerciseLogs,
  favoriteMeals,
  foodLogs,
  reminderSchedules,
  sleepLogs,
  waterLogs,
  waterPresets,
  workoutSets,
  workoutTemplateExercises,
  workoutTemplates,
} from "@/db/schema";
import { toCsv } from "@/lib/health/export";
import { formatVolume, type UnitSystem } from "@/lib/health/units";
import { requireApiSession } from "@/lib/session";
import { ensureUserPreferences, toPublicPreferences } from "@/lib/user-defaults";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const { session, errorResponse } = await requireApiSession();
  if (errorResponse) return errorResponse;

  const { searchParams } = new URL(request.url);
  const format = searchParams.get("format") === "csv" ? "csv" : "json";
  const userId = session.user.id;

  const [
    prefs,
    presets,
    water,
    food,
    favorites,
    exercise,
    sets,
    sleep,
    templates,
    templateExercises,
    customExercises,
    reminders,
    insights,
  ] = await Promise.all([
    ensureUserPreferences(userId),
    db
      .select()
      .from(waterPresets)
      .where(and(eq(waterPresets.userId, userId), isNull(waterPresets.deletedAt)))
      .orderBy(asc(waterPresets.sortOrder)),
    db
      .select()
      .from(waterLogs)
      .where(and(eq(waterLogs.userId, userId), isNull(waterLogs.deletedAt)))
      .orderBy(desc(waterLogs.loggedAt)),
    db
      .select()
      .from(foodLogs)
      .where(and(eq(foodLogs.userId, userId), isNull(foodLogs.deletedAt)))
      .orderBy(desc(foodLogs.loggedAt)),
    db
      .select()
      .from(favoriteMeals)
      .where(and(eq(favoriteMeals.userId, userId), isNull(favoriteMeals.deletedAt))),
    db
      .select()
      .from(exerciseLogs)
      .where(and(eq(exerciseLogs.userId, userId), isNull(exerciseLogs.deletedAt)))
      .orderBy(desc(exerciseLogs.startedAt)),
    db
      .select()
      .from(workoutSets)
      .where(and(eq(workoutSets.userId, userId), isNull(workoutSets.deletedAt)))
      .orderBy(asc(workoutSets.setNumber)),
    db
      .select()
      .from(sleepLogs)
      .where(and(eq(sleepLogs.userId, userId), isNull(sleepLogs.deletedAt)))
      .orderBy(desc(sleepLogs.wakeTime)),
    db
      .select()
      .from(workoutTemplates)
      .where(
        and(eq(workoutTemplates.userId, userId), isNull(workoutTemplates.deletedAt))
      )
      .orderBy(desc(workoutTemplates.updatedAt)),
    db
      .select()
      .from(workoutTemplateExercises)
      .where(
        and(
          eq(workoutTemplateExercises.userId, userId),
          isNull(workoutTemplateExercises.deletedAt)
        )
      )
      .orderBy(asc(workoutTemplateExercises.sortOrder)),
    db
      .select()
      .from(exerciseLibrary)
      .where(
        and(
          eq(exerciseLibrary.userId, userId),
          eq(exerciseLibrary.isCustom, true),
          isNull(exerciseLibrary.deletedAt)
        )
      )
      .orderBy(asc(exerciseLibrary.name)),
    db.select().from(reminderSchedules).where(eq(reminderSchedules.userId, userId)),
    db
      .select()
      .from(aiInsights)
      .where(eq(aiInsights.userId, userId))
      .orderBy(desc(aiInsights.createdAt)),
  ]);

  const dateStamp = new Date().toISOString().slice(0, 10);

  if (format === "csv") {
    type ExportRow = {
      domain: string;
      timestamp: string;
      title: string;
      primaryValue: string;
      secondaryValue: string;
      notes: string;
    };

    const unitSystem: UnitSystem =
      prefs.unitSystem === "imperial" ? "imperial" : "metric";
    const rows: ExportRow[] = [
      ...water.map((w) => ({
        domain: "water",
        timestamp: w.loggedAt.toISOString(),
        title: w.beverageType,
        primaryValue: formatVolume(w.amountMl, unitSystem),
        secondaryValue: `${formatVolume(w.effectiveMl, unitSystem)} effective`,
        notes: w.notes ?? "",
      })),
      ...food.map((f) => ({
        domain: "food",
        timestamp: f.loggedAt.toISOString(),
        title: `${f.mealType}: ${f.name}`,
        primaryValue: `${f.calories} kcal`,
        secondaryValue: `P:${f.proteinG}g C:${f.carbsG}g F:${f.fatG}g`,
        notes: f.notes ?? "",
      })),
      ...exercise.map((e) => ({
        domain: "exercise",
        timestamp: e.startedAt.toISOString(),
        title: `${e.category}: ${e.title}`,
        primaryValue: `${e.durationMinutes} min`,
        secondaryValue: e.caloriesBurned ? `${e.caloriesBurned} kcal` : e.intensity,
        notes: e.notes ?? "",
      })),
      ...sleep.map((s) => ({
        domain: "sleep",
        timestamp: s.wakeTime.toISOString(),
        title: s.isNap ? "Nap" : "Night Sleep",
        primaryValue: `${s.durationMinutes} min`,
        secondaryValue: s.qualityRating === null ? "" : `Quality ${s.qualityRating}/5`,
        notes: s.notes ?? "",
      })),
    ].sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp));

    const csv = toCsv(rows, [
      { header: "Domain", accessor: (r) => r.domain },
      { header: "Timestamp", accessor: (r) => r.timestamp },
      { header: "Title", accessor: (r) => r.title },
      { header: "Primary Value", accessor: (r) => r.primaryValue },
      { header: "Details", accessor: (r) => r.secondaryValue },
      { header: "Notes", accessor: (r) => r.notes },
    ]);

    return new NextResponse(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="diel-export-${dateStamp}.csv"`,
      },
    });
  }

  const setsByExercise = new Map<string, typeof sets>();
  for (const s of sets) {
    const list = setsByExercise.get(s.exerciseLogId) ?? [];
    list.push(s);
    setsByExercise.set(s.exerciseLogId, list);
  }

  const exercisesByTemplate = new Map<string, typeof templateExercises>();
  for (const ex of templateExercises) {
    const list = exercisesByTemplate.get(ex.templateId) ?? [];
    list.push(ex);
    exercisesByTemplate.set(ex.templateId, list);
  }

  const payload = {
    exportedAt: new Date().toISOString(),
    user: {
      id: session.user.id,
      name: session.user.name,
      email: session.user.email,
    },
    preferences: {
      ...toPublicPreferences(prefs),
      aiProvider: prefs.aiProvider,
    },
    waterPresets: presets,
    waterLogs: water,
    foodLogs: food,
    favoriteMeals: favorites,
    exerciseLogs: exercise.map((ex) => ({
      ...ex,
      sets: setsByExercise.get(ex.id) ?? [],
    })),
    workoutTemplates: templates.map((tpl) => ({
      ...tpl,
      exercises: exercisesByTemplate.get(tpl.id) ?? [],
    })),
    customExercises,
    sleepLogs: sleep,
    reminders,
    aiInsights: insights,
  };

  return new NextResponse(JSON.stringify(payload, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="diel-export-${dateStamp}.json"`,
    },
  });
}
