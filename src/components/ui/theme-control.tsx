"use client";

import { useTheme } from "next-themes";
import { useSyncExternalStore } from "react";
import { Segmented } from "./form";

const THEME_OPTIONS = [
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
  { value: "system", label: "Auto" },
] as const;

const emptySubscribe = () => () => {};

export function ThemeControl() {
  const { theme, setTheme } = useTheme();
  // The stored theme is only known in the browser.
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
  return (
    <Segmented
      ariaLabel="Theme"
      options={THEME_OPTIONS}
      value={mounted ? ((theme ?? "system") as "light" | "dark" | "system") : null}
      onChange={setTheme}
    />
  );
}
