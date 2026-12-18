"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { WorkoutTemplateDto } from "@/lib/types";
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

interface LogContextValue {
  openLog: (
    kind: LogKind,
    options?: {
      meal?: MealType;
      foodTab?: "manual" | "search";
      template?: WorkoutTemplateDto;
      exercise?: { name: string; category: string };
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
    foodTab?: "manual" | "search";
    template?: WorkoutTemplateDto;
    exercise?: { name: string; category: string };
    key: number;
    direction: SwapDirection;
  }>({
    open: false,
    kind: "menu",
    key: 0,
    direction: "none",
  });

  const openLog = useCallback<LogContextValue["openLog"]>((kind, options) => {
    setState((prev) => ({
      open: true,
      kind,
      meal: options?.meal,
      foodTab: options?.foodTab,
      template: options?.template,
      exercise: options?.exercise,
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
      : TITLES[state.kind];

  return (
    <LogContext.Provider value={value}>
      {children}
      <Sheet open={state.open} onClose={close} title={title}>
        {state.key === 0 ? null : (
          <ViewSwap
            swapKey={state.key}
            direction={state.direction}
            className="flex min-h-0 flex-1 flex-col"
          >
            {state.kind === "menu" ? (
              <LogMenu onPick={openLog} onDone={close} />
            ) : state.kind === "water" ? (
              <WaterForm onDone={close} />
            ) : state.kind === "preset" ? (
              <PresetForm onDone={close} />
            ) : state.kind === "food" ? (
              <FoodForm
                meal={state.meal}
                initialTab={state.foodTab}
                onDone={close}
              />
            ) : state.kind === "exercise" ? (
              <ExerciseForm
                template={state.template}
                initialExercise={state.exercise}
                onDone={close}
              />
            ) : state.kind === "template" ? (
              <WorkoutTemplateForm template={state.template} onDone={close} />
            ) : (
              <SleepForm onDone={close} />
            )}
          </ViewSwap>
        )}
      </Sheet>
    </LogContext.Provider>
  );
}
