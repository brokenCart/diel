"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { messageOf, sendJson } from "@/lib/api-client";
import { getTodayDateStr } from "@/lib/health/dates";
import type { UnitSystem } from "@/lib/health/units";
import type {
  DashboardResponseDto,
  FavoriteMealDto,
  WorkoutTemplateDto,
} from "@/lib/types";
import type { Domain } from "@/components/ui/icons";

export interface CreateLogResponse {
  log: { id: string };
  prCount?: number;
}

interface Notice {
  id: number;
  text: string;
  tone: "success" | "error";
  undo?: () => Promise<void>;
}

export interface ShellUser {
  name: string;
  email: string;
}

interface DayContextValue {
  user: ShellUser;
  dateStr: string;
  todayStr: string;
  setDate: (next: string) => void;
  data: DashboardResponseDto | null;
  favorites: FavoriteMealDto[];
  templates: WorkoutTemplateDto[];
  unitSystem: UnitSystem;
  /** True while a different day is loading over the one on screen. */
  switching: boolean;
  /** Why the day could not load. Failed actions go to `notifyError`. */
  error: string | null;
  refresh: () => Promise<void>;
  /** Timestamp for a new entry: now for today, the same clock time otherwise. */
  logTimestamp: () => string;
  /** Creates an entry, refreshes the day, and offers Undo. */
  createLog: (
    domain: Domain,
    body: unknown,
    notice: string | ((res: CreateLogResponse) => string)
  ) => Promise<void>;
  deleteLog: (domain: Domain, id: string) => Promise<void>;
  /** Shows a short confirmation without Undo. */
  notify: (text: string) => void;
  notifyError: (text: string) => void;
  notice: Notice | null;
  dismissNotice: () => void;
}

const DayContext = createContext<DayContextValue | null>(null);

export function useDay(): DayContextValue {
  const value = useContext(DayContext);
  if (!value) throw new Error("useDay must be used inside DayProvider");
  return value;
}

function localToday(): string {
  return getTodayDateStr(
    typeof window === "undefined" ? 0 : new Date().getTimezoneOffset()
  );
}

async function fetchDay(dateStr: string) {
  const tzOffset = new Date().getTimezoneOffset();
  const [dayRes, favoritesRes, templatesRes] = await Promise.all([
    fetch(
      `/api/dashboard?date=${encodeURIComponent(dateStr)}&tzOffset=${tzOffset}`,
      { cache: "no-store" }
    ),
    fetch("/api/food/favorites", { cache: "no-store" }),
    fetch("/api/exercise/templates", { cache: "no-store" }),
  ]);
  if (!dayRes.ok) {
    const body = await dayRes.json().catch(() => ({}));
    throw new Error(body.error || "Could not load this day");
  }
  const data: DashboardResponseDto = await dayRes.json();
  const favorites: FavoriteMealDto[] = favoritesRes.ok
    ? ((await favoritesRes.json()).favorites ?? [])
    : [];
  const templates: WorkoutTemplateDto[] = templatesRes.ok
    ? ((await templatesRes.json()).templates ?? [])
    : [];
  return { data, favorites, templates };
}

export function DayProvider({
  user,
  children,
}: {
  user: ShellUser;
  children: ReactNode;
}) {
  const [dateStr, setDateStr] = useState(localToday);
  const [data, setData] = useState<DashboardResponseDto | null>(null);
  const [favorites, setFavorites] = useState<FavoriteMealDto[]>([]);
  const [templates, setTemplates] = useState<WorkoutTemplateDto[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  // Only the newest request may write state, so quick taps cannot show an old day.
  const requestRef = useRef(0);

  const load = useCallback(async (target: string) => {
    const request = ++requestRef.current;
    try {
      const next = await fetchDay(target);
      if (request !== requestRef.current) return;
      setData(next.data);
      setFavorites(next.favorites);
      setTemplates(next.templates);
      setError(null);
    } catch (err) {
      if (request !== requestRef.current) return;
      setError(messageOf(err, "Could not load this day"));
    }
  }, []);

  useEffect(() => {
    // State is only written after the fetch resolves.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load(dateStr);
  }, [dateStr, load]);

  const refresh = useCallback(() => load(dateStr), [dateStr, load]);

  const logTimestamp = useCallback(() => {
    const now = new Date();
    if (dateStr === localToday()) return now.toISOString();
    const [y, m, d] = dateStr.split("-").map(Number);
    return new Date(
      y,
      m - 1,
      d,
      now.getHours(),
      now.getMinutes(),
      now.getSeconds()
    ).toISOString();
  }, [dateStr]);

  const notify = useCallback((text: string, undo?: () => Promise<void>) => {
    setNotice((prev) => ({
      id: (prev?.id ?? 0) + 1,
      text,
      tone: "success",
      undo,
    }));
  }, []);

  const notifyError = useCallback((text: string) => {
    setNotice((prev) => ({ id: (prev?.id ?? 0) + 1, text, tone: "error" }));
  }, []);

  const deleteLog = useCallback(
    async (domain: Domain, id: string) => {
      await sendJson(`/api/${domain}/${id}`, "DELETE", "Could not delete entry");
      await refresh();
    },
    [refresh]
  );

  const createLog = useCallback(
    async (
      domain: Domain,
      body: unknown,
      noticeArg: string | ((res: CreateLogResponse) => string)
    ) => {
      const res = await sendJson<CreateLogResponse>(
        `/api/${domain}`,
        "POST",
        "Could not save entry",
        body
      );
      await refresh();
      const text = typeof noticeArg === "function" ? noticeArg(res) : noticeArg;
      notify(text, () => deleteLog(domain, res.log.id));
    },
    [deleteLog, notify, refresh]
  );

  const dismissNotice = useCallback(() => setNotice(null), []);

  const value = useMemo<DayContextValue>(
    () => ({
      user,
      dateStr,
      todayStr: localToday(),
      setDate: setDateStr,
      data,
      favorites,
      templates,
      unitSystem: data?.preferences.unitSystem ?? "metric",
      switching: data !== null && data.date !== dateStr && error === null,
      error,
      refresh,
      logTimestamp,
      createLog,
      deleteLog,
      notify,
      notifyError,
      notice,
      dismissNotice,
    }),
    [
      user,
      dateStr,
      data,
      favorites,
      templates,
      error,
      refresh,
      logTimestamp,
      createLog,
      deleteLog,
      notify,
      notifyError,
      notice,
      dismissNotice,
    ]
  );

  return <DayContext.Provider value={value}>{children}</DayContext.Provider>;
}
