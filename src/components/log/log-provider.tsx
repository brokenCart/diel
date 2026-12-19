"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type {
  ExerciseLogDto,
  FoodLogDto,
  SleepLogDto,
  WaterLogDto,
  WorkoutTemplateDto,
} from "@/lib/types";
import type { MealType } from "@/lib/validators/food";
import type { Domain } from "@/components/ui/icons";
import { ViewSwap, type SwapDirection } from "@/components/ui/motion";
import { Sheet } from "@/components/ui/sheet";
import { ExerciseForm } from "./exercise-form";
import { FoodForm } from "./food-form";
import { LogMenu } from "./log-menu";
import { SleepForm } from "./sleep-form";
import { PresetForm, WaterForm } from "./water-form";
import { WorkoutTemplateForm } from "./workout-template-form";

type LogKind = Domain | "menu" | "preset" | "template";

const TITLES: Record<Exclude<LogKind, "template">, string> = {
  menu: "Log",
  water: "Drink",
  preset: "New preset",
  food: "Meal",
  exercise: "Workout",
  sleep: "Sleep",
};

const EDIT_TITLES: Record<Domain, string> = {
  water: "Edit drink",
  food: "Edit meal",
  exercise: "Edit workout",
  sleep: "Edit sleep",
};

interface LogContextValue {
  openLog: (
    kind: LogKind,
    options?: {
      meal?: MealType;
      foodTab?: "manual" | "search" | "ai";
      template?: WorkoutTemplateDto;
      exercise?: { name: string; category: string };
      waterLog?: WaterLogDto;
      foodLog?: FoodLogDto;
      exerciseLog?: ExerciseLogDto;
      sleepLog?: SleepLogDto;
    }
  ) => void;
}

const LogContext = createContext<LogContextValue | null>(null);

export function useLog(): LogContextValue {
  const value = useContext(LogContext);
  if (!value) throw new Error("useLog must be used inside LogProvider");
  return value;
}

export function LogProvider({ children }: { children: ReactNode }) {
  // Kept after closing so the form stays in place while the sheet slides away.
  const [state, setState] = useState<{
    open: boolean;
    kind: LogKind;
    meal?: MealType;
    foodTab?: "manual" | "search" | "ai";
    template?: WorkoutTemplateDto;
    exercise?: { name: string; category: string };
    waterLog?: WaterLogDto;
    foodLog?: FoodLogDto;
    exerciseLog?: ExerciseLogDto;
    sleepLog?: SleepLogDto;
    key: number;
    direction: SwapDirection;
  }>({
    open: false,
    kind: "menu",
    key: 0,
    direction: "none",
  });
  // Unmounts closed sheet contents after the 280ms slide-out finishes so
  // camera streams, timers, and drafts never linger in the hidden dialog.
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    if (state.open || !mounted) return;
    const timer = window.setTimeout(() => setMounted(false), 300);
    return () => window.clearTimeout(timer);
  }, [state.open, mounted]);

  const openLog = useCallback<LogContextValue["openLog"]>((kind, options) => {
    setMounted(true);
    setState((prev) => ({
      open: true,
      kind,
      meal: options?.meal,
      foodTab: options?.foodTab,
      template: options?.template,
      exercise: options?.exercise,
      waterLog: options?.waterLog,
      foodLog: options?.foodLog,
      exerciseLog: options?.exerciseLog,
      sleepLog: options?.sleepLog,
      key: prev.key + 1,
      direction: prev.open ? "forward" : "none",
    }));
  }, []);
  const close = useCallback(
    () => setState((prev) => ({ ...prev, open: false })),
    []
  );
  const value = useMemo(() => ({ openLog }), [openLog]);

  const title =
    state.kind === "template"
      ? state.template
        ? "Edit template"
        : "New template"
      : state.kind === "water" && state.waterLog
        ? EDIT_TITLES.water
        : state.kind === "food" && state.foodLog
          ? EDIT_TITLES.food
          : state.kind === "exercise" && state.exerciseLog
            ? EDIT_TITLES.exercise
            : state.kind === "sleep" && state.sleepLog
              ? EDIT_TITLES.sleep
              : TITLES[state.kind];

  return (
    <LogContext.Provider value={value}>
      {children}
      <Sheet open={state.open} onClose={close} title={title}>
        {state.key === 0 || !mounted ? null : (
          <ViewSwap
            swapKey={state.key}
            direction={state.direction}
            className="flex min-h-0 flex-1 flex-col"
          >
            {state.kind === "menu" ? (
              <LogMenu onPick={openLog} onDone={close} />
            ) : state.kind === "water" ? (
              <WaterForm initialLog={state.waterLog} onDone={close} />
            ) : state.kind === "preset" ? (
              <PresetForm onDone={close} />
            ) : state.kind === "food" ? (
              <FoodForm
                initialLog={state.foodLog}
                meal={state.meal}
                initialTab={state.foodTab}
                sheetOpen={state.open}
                onDone={close}
              />
            ) : state.kind === "exercise" ? (
              <ExerciseForm
                initialLog={state.exerciseLog}
                template={state.template}
                initialExercise={state.exercise}
                sheetOpen={state.open}
                onDone={close}
              />
            ) : state.kind === "template" ? (
              <WorkoutTemplateForm template={state.template} onDone={close} />
            ) : (
              <SleepForm initialLog={state.sleepLog} onDone={close} />
            )}
          </ViewSwap>
        )}
      </Sheet>
    </LogContext.Provider>
  );
}
