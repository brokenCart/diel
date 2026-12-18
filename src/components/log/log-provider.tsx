"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { MealType } from "@/lib/validators/food";
import type { Domain } from "@/components/ui/icons";
import { Sheet } from "@/components/ui/sheet";
import { ExerciseForm } from "./exercise-form";
import { FoodForm } from "./food-form";
import { LogMenu } from "./log-menu";
import { SleepForm } from "./sleep-form";
import { PresetForm, WaterForm } from "./water-form";

type LogKind = Domain | "menu" | "preset";

const TITLES: Record<LogKind, string> = {
  menu: "Log",
  water: "Drink",
  preset: "New preset",
  food: "Meal",
  exercise: "Workout",
  sleep: "Sleep",
};

interface LogContextValue {
  openLog: (kind: LogKind, options?: { meal?: MealType }) => void;
}

const LogContext = createContext<LogContextValue | null>(null);

export function useLog(): LogContextValue {
  const value = useContext(LogContext);
  if (!value) throw new Error("useLog must be used inside LogProvider");
  return value;
}

export function LogProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  // Kept after closing so the form stays in place while the sheet slides away.
  const [view, setView] = useState<{ kind: LogKind; meal?: MealType; key: number }>({
    kind: "menu",
    key: 0,
  });

  const openLog = useCallback<LogContextValue["openLog"]>((kind, options) => {
    setView((prev) => ({ kind, meal: options?.meal, key: prev.key + 1 }));
    setOpen(true);
  }, []);
  const close = useCallback(() => setOpen(false), []);
  const value = useMemo(() => ({ openLog }), [openLog]);

  return (
    <LogContext.Provider value={value}>
      {children}
      <Sheet open={open} onClose={close} title={TITLES[view.kind]}>
        {view.key === 0 ? null : view.kind === "menu" ? (
          <LogMenu key={view.key} onPick={openLog} onDone={close} />
        ) : view.kind === "water" ? (
          <WaterForm key={view.key} onDone={close} />
        ) : view.kind === "preset" ? (
          <PresetForm key={view.key} onDone={close} />
        ) : view.kind === "food" ? (
          <FoodForm key={view.key} meal={view.meal} onDone={close} />
        ) : view.kind === "exercise" ? (
          <ExerciseForm key={view.key} onDone={close} />
        ) : (
          <SleepForm key={view.key} onDone={close} />
        )}
      </Sheet>
    </LogContext.Provider>
  );
}
