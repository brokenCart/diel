"use client";

import { useCallback, useEffect, useState } from "react";
import { Plus, Star, Trash2, Utensils } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { DateNavigator } from "@/components/ui/date-navigator";
import { Input, Label, Select } from "@/components/ui/input";
import { ProgressRing } from "@/components/ui/progress-ring";
import { getTodayDateStr } from "@/lib/health/dates";
import type { DashboardResponseDto, FavoriteMealDto, FoodLogDto } from "@/lib/types";
import { MEAL_TYPES, type MealType } from "@/lib/validators/food";

function buildIsoForDate(dateStr: string): string {
  const todayStr = getTodayDateStr(new Date().getTimezoneOffset());
  if (dateStr === todayStr) return new Date().toISOString();
  const now = new Date();
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(y, m - 1, d, now.getHours(), now.getMinutes()).toISOString();
}

function MacroBar({
  label,
  value,
  goal,
  colorClass,
}: {
  label: string;
  value: number;
  goal: number;
  colorClass: string;
}) {
  const pct = Math.min(100, Math.round((value / Math.max(1, goal)) * 100));
  return (
    <div className="space-y-1">
      <div className="flex justify-between text-xs">
        <span className="font-medium text-zinc-700 dark:text-zinc-300">{label}</span>
        <span className="text-zinc-500 dark:text-zinc-400">
          {value}g / {goal}g
        </span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
        <div
          className={`h-full rounded-full transition-all ${colorClass}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

export function FoodClient() {
  const [dateStr, setDateStr] = useState(() =>
    getTodayDateStr(typeof window !== "undefined" ? new Date().getTimezoneOffset() : 0)
  );
  const [data, setData] = useState<DashboardResponseDto | null>(null);
  const [favorites, setFavorites] = useState<FavoriteMealDto[]>([]);

  const [mealType, setMealType] = useState<MealType>("breakfast");
  const [name, setName] = useState("");
  const [calories, setCalories] = useState("");
  const [proteinG, setProteinG] = useState("");
  const [carbsG, setCarbsG] = useState("");
  const [fatG, setFatG] = useState("");
  const [notes, setNotes] = useState("");
  const [saveAsFavorite, setSaveAsFavorite] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(async (targetDate: string) => {
    const tzOffset = new Date().getTimezoneOffset();
    const [dashRes, favRes] = await Promise.all([
      fetch(
        `/api/dashboard?date=${encodeURIComponent(targetDate)}&tzOffset=${tzOffset}`,
        { cache: "no-store" }
      ),
      fetch("/api/food/favorites", { cache: "no-store" }),
    ]);

    if (dashRes.ok) {
      setData(await dashRes.json());
    }
    if (favRes.ok) {
      const favJson = await favRes.json();
      setFavorites(favJson.favorites ?? []);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const tzOffset = new Date().getTimezoneOffset();
    Promise.all([
      fetch(
        `/api/dashboard?date=${encodeURIComponent(dateStr)}&tzOffset=${tzOffset}`,
        { cache: "no-store" }
      ),
      fetch("/api/food/favorites", { cache: "no-store" }),
    ]).then(async ([dashRes, favRes]) => {
      if (!active) return;
      if (dashRes.ok) {
        setData(await dashRes.json());
      }
      if (favRes.ok) {
        const favJson = await favRes.json();
        setFavorites(favJson.favorites ?? []);
      }
    });
    return () => {
      active = false;
    };
  }, [dateStr]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/food", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mealType,
          name: name.trim(),
          calories: Math.max(0, Math.round(Number(calories) || 0)),
          proteinG: Math.max(0, Number(proteinG) || 0),
          carbsG: Math.max(0, Number(carbsG) || 0),
          fatG: Math.max(0, Number(fatG) || 0),
          loggedAt: buildIsoForDate(dateStr),
          notes: notes.trim() || null,
          saveAsFavorite,
        }),
      });
      if (res.ok) {
        setName("");
        setCalories("");
        setProteinG("");
        setCarbsG("");
        setFatG("");
        setNotes("");
        setSaveAsFavorite(false);
        await loadData(dateStr);
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleLogFavorite(fav: FavoriteMealDto) {
    setSubmitting(true);
    try {
      const res = await fetch("/api/food", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mealType: fav.mealType,
          name: fav.name,
          calories: fav.calories,
          proteinG: fav.proteinG,
          carbsG: fav.carbsG,
          fatG: fav.fatG,
          fiberG: fav.fiberG,
          servingSize: fav.servingSize,
          servingUnit: fav.servingUnit,
          loggedAt: buildIsoForDate(dateStr),
        }),
      });
      if (res.ok) {
        await loadData(dateStr);
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDeleteFavorite(id: string) {
    const res = await fetch(`/api/food/favorites?id=${id}`, { method: "DELETE" });
    if (res.ok) {
      await loadData(dateStr);
    }
  }

  async function handleDeleteLog(id: string) {
    const res = await fetch(`/api/food/${id}`, { method: "DELETE" });
    if (res.ok) {
      await loadData(dateStr);
    }
  }

  const food = data?.summary.food;
  const logsByMeal = MEAL_TYPES.reduce<Record<MealType, FoodLogDto[]>>(
    (acc, type) => {
      acc[type] = (food?.logs ?? []).filter((l) => l.mealType === type);
      return acc;
    },
    { breakfast: [], lunch: [], dinner: [], snack: [] }
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
            <Utensils className="h-6 w-6 text-emerald-500" />
            Food & Nutrition
          </h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Meals, calories, macros, and saved favorites
          </p>
        </div>
        <DateNavigator dateStr={dateStr} onChange={setDateStr} />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Daily Summary */}
        <Card className="space-y-5">
          <div className="flex items-center gap-4">
            <ProgressRing
              value={food?.totalCalories ?? 0}
              max={food?.calorieGoalKcal ?? 2000}
              size={112}
              strokeWidth={10}
              colorClass="text-emerald-500"
            >
              <div className="text-base font-bold">{food?.totalCalories ?? 0}</div>
              <div className="text-[10px] text-zinc-500">kcal</div>
            </ProgressRing>
            <div>
              <div className="text-sm text-zinc-500 dark:text-zinc-400">
                Daily Calorie Target
              </div>
              <div className="text-xl font-bold">
                {food?.calorieGoalKcal ?? 2000} kcal
              </div>
              <div className="text-xs text-emerald-600 dark:text-emerald-400">
                {Math.max(
                  0,
                  (food?.calorieGoalKcal ?? 2000) - (food?.totalCalories ?? 0)
                )}{" "}
                kcal remaining
              </div>
            </div>
          </div>

          <div className="space-y-3">
            <MacroBar
              label="Protein"
              value={food?.proteinG ?? 0}
              goal={food?.proteinGoalG ?? 150}
              colorClass="bg-emerald-500"
            />
            <MacroBar
              label="Carbs"
              value={food?.carbsG ?? 0}
              goal={food?.carbsGoalG ?? 200}
              colorClass="bg-sky-500"
            />
            <MacroBar
              label="Fat"
              value={food?.fatG ?? 0}
              goal={food?.fatGoalG ?? 65}
              colorClass="bg-amber-500"
            />
          </div>
        </Card>

        {/* Log Meal Form */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Log a Meal</CardTitle>
          </CardHeader>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <Label htmlFor="food-meal-type">Meal Type</Label>
                <Select
                  id="food-meal-type"
                  value={mealType}
                  onChange={(e) => setMealType(e.target.value as MealType)}
                >
                  {MEAL_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t[0].toUpperCase() + t.slice(1)}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="sm:col-span-2">
                <Label htmlFor="food-name">Food / Meal Name</Label>
                <Input
                  id="food-name"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Oatmeal with blueberries & whey"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div>
                <Label htmlFor="food-kcal">Calories (kcal)</Label>
                <Input
                  id="food-kcal"
                  type="number"
                  min={0}
                  value={calories}
                  onChange={(e) => setCalories(e.target.value)}
                  placeholder="450"
                />
              </div>
              <div>
                <Label htmlFor="food-protein">Protein (g)</Label>
                <Input
                  id="food-protein"
                  type="number"
                  step="0.1"
                  min={0}
                  value={proteinG}
                  onChange={(e) => setProteinG(e.target.value)}
                  placeholder="30"
                />
              </div>
              <div>
                <Label htmlFor="food-carbs">Carbs (g)</Label>
                <Input
                  id="food-carbs"
                  type="number"
                  step="0.1"
                  min={0}
                  value={carbsG}
                  onChange={(e) => setCarbsG(e.target.value)}
                  placeholder="52"
                />
              </div>
              <div>
                <Label htmlFor="food-fat">Fat (g)</Label>
                <Input
                  id="food-fat"
                  type="number"
                  step="0.1"
                  min={0}
                  value={fatG}
                  onChange={(e) => setFatG(e.target.value)}
                  placeholder="11"
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label htmlFor="food-notes">Notes (optional)</Label>
                <Input
                  id="food-notes"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Homemade, high energy"
                />
              </div>
              <div className="flex items-end justify-between gap-3">
                <label className="flex cursor-pointer items-center gap-2 pb-2 text-xs font-medium text-zinc-600 dark:text-zinc-400">
                  <input
                    type="checkbox"
                    checked={saveAsFavorite}
                    onChange={(e) => setSaveAsFavorite(e.target.checked)}
                    className="h-4 w-4 rounded accent-emerald-500"
                  />
                  Save to favorites
                </label>
                <Button type="submit" disabled={submitting}>
                  Add Meal
                </Button>
              </div>
            </div>
          </form>
        </Card>
      </div>

      {/* Saved Favorites */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Star className="h-4 w-4 text-amber-500" />
            <CardTitle>Saved Favorites</CardTitle>
          </div>
          <span className="text-xs text-zinc-500 dark:text-zinc-400">
            Click to quick-log
          </span>
        </CardHeader>

        {favorites.length === 0 ? (
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Check &ldquo;Save to favorites&rdquo; when logging a meal to enable 1-tap re-logging here.
          </p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {favorites.map((fav) => (
              <div
                key={fav.id}
                className="inline-flex items-center gap-1 rounded-xl border border-zinc-200 bg-zinc-50 p-1 pl-2.5 dark:border-zinc-800 dark:bg-zinc-950"
              >
                <button
                  type="button"
                  onClick={() => handleLogFavorite(fav)}
                  disabled={submitting}
                  className="inline-flex items-center gap-1.5 text-xs font-medium hover:text-emerald-600 dark:hover:text-emerald-400 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5 text-emerald-500" />
                  <span>{fav.name}</span>
                  <span className="text-zinc-400">({fav.calories} kcal)</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteFavorite(fav.id)}
                  className="rounded-lg p-1 text-zinc-400 hover:text-red-500 cursor-pointer"
                  aria-label={`Remove ${fav.name} from favorites`}
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Meals grouped by meal type */}
      <div className="grid gap-4 md:grid-cols-2">
        {MEAL_TYPES.map((type) => {
          const items = logsByMeal[type];
          const sectionKcal = items.reduce((s, item) => s + item.calories, 0);
          return (
            <Card key={type}>
              <CardHeader>
                <div className="flex items-center gap-2">
                  <Badge variant="food">{type[0].toUpperCase() + type.slice(1)}</Badge>
                </div>
                <span className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">
                  {sectionKcal} kcal
                </span>
              </CardHeader>

              {items.length === 0 ? (
                <div className="py-4 text-xs text-zinc-400">No items logged</div>
              ) : (
                <ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
                  {items.map((item) => (
                    <li
                      key={item.id}
                      className="flex items-start justify-between gap-2 py-2.5"
                    >
                      <div className="min-w-0">
                        <div className="truncate text-sm font-medium">{item.name}</div>
                        <div className="text-xs text-zinc-500 dark:text-zinc-400">
                          {item.calories} kcal • P {item.proteinG}g • C {item.carbsG}g • F{" "}
                          {item.fatG}g
                        </div>
                        {item.notes ? (
                          <div className="mt-0.5 text-xs text-zinc-400">
                            {item.notes}
                          </div>
                        ) : null}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteLog(item.id)}
                        className="rounded-lg p-1 text-zinc-400 hover:text-red-500 cursor-pointer"
                        aria-label={`Delete ${item.name}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          );
        })}
      </div>
    </div>
  );
}
