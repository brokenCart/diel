"use client";

import { liveQuery } from "dexie";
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
import { DielDatabase } from "@/lib/offline/db";
import { readDay, type DayData } from "@/lib/offline/day";
import {
  removeEntry,
  removeFavorite,
  removePreset,
  removeTemplate,
  saveEntry,
  savePreferences as saveOfflinePreferences,
  savePreset as saveOfflinePreset,
  saveTemplate as saveOfflineTemplate,
} from "@/lib/offline/entries";
import type { SyncFailure } from "@/lib/offline/sync";
import { getTodayDateStr } from "@/lib/health/dates";
import type { UnitSystem } from "@/lib/health/units";
import type {
  DashboardResponseDto,
  FavoriteMealDto,
  UserPreferencesDto,
  WorkoutTemplateDto,
} from "@/lib/types";
import type { Domain } from "@/components/ui/icons";
import { useSync, type SyncState } from "./use-sync";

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
  id: string;
  name: string;
  email: string;
}

interface DayContextValue {
  user: ShellUser;
  updateUserName: (name: string) => void;
  offlineDb: DielDatabase | null;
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
  sync: SyncState;
  /** Timestamp for a new entry: now for today, the same clock time otherwise. */
  logTimestamp: () => string;
  /** Saves an entry on this device, queues it for the server, and offers Undo. */
  createLog: (
    domain: Domain,
    body: unknown,
    notice: string | ((res: CreateLogResponse) => string)
  ) => Promise<void>;
  updateLog: (
    domain: Domain,
    id: string,
    body: unknown,
    notice: string | ((res: CreateLogResponse) => string)
  ) => Promise<void>;
  deleteLog: (domain: Domain, id: string) => Promise<void>;
  savePreferences: (patch: Partial<Omit<UserPreferencesDto, "userId">>) => Promise<void>;
  savePreset: (body: unknown) => Promise<void>;
  deletePreset: (id: string) => Promise<void>;
  deleteFavorite: (id: string) => Promise<void>;
  saveTemplate: (body: unknown, id?: string) => Promise<void>;
  deleteTemplate: (id: string) => Promise<void>;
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

/** One stable empty list, so context consumers do not re-render. */
const NONE: never[] = [];

const LOAD_ERRORS: Record<SyncFailure, string> = {
  offline: "Could not load your data. Check your connection.",
  "signed-out": "You are signed out. Sign in to load your data.",
  server: "Could not load your data",
};

/** Loads a day from the server, for browsers that block IndexedDB. */
async function fetchDay(dateStr: string): Promise<DayData> {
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
  const [currentUser, setCurrentUser] = useState(user);
  if (user.id !== currentUser.id) setCurrentUser(user);
  const [dateStr, setDateStr] = useState(localToday);
  const [db] = useState(() => new DielDatabase(user.id));
  // IndexedDB can be blocked, for example in private windows. Then every read
  // and write goes straight to the server.
  const [remote, setRemote] = useState(false);
  const [day, setDay] = useState<DayData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  // Only the newest request may write state, so quick taps cannot show an old day.
  const requestRef = useRef(0);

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

  const handleRejected = useCallback(
    (reason: string) => notifyError(`Entry not saved. ${reason}`),
    [notifyError]
  );
  const sync = useSync(db, handleRejected, !remote);

  const showDay = useCallback((next: DayData) => {
    setDay(next);
    setError(null);
  }, []);

  useEffect(() => {
    if (remote) return;
    // `liveQuery` ignores a database that cannot open, so check that here.
    db.open().catch(() => setRemote(true));
    // Runs again whenever the day's entries change, in this tab or another one.
    const subscription = liveQuery(() =>
      readDay(db, dateStr, new Date().getTimezoneOffset())
    ).subscribe({
      next: (next) => {
        if (next) showDay(next);
      },
      error: () => setRemote(true),
    });
    return () => subscription.unsubscribe();
  }, [db, dateStr, remote, showDay]);

  const load = useCallback(
    async (target: string) => {
      const request = ++requestRef.current;
      try {
        const next = await fetchDay(target);
        if (request === requestRef.current) showDay(next);
      } catch (err) {
        if (request !== requestRef.current) return;
        setError(messageOf(err, "Could not load this day"));
      }
    },
    [showDay]
  );

  useEffect(() => {
    // State is only written after the fetch resolves.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (remote) void load(dateStr);
  }, [remote, dateStr, load]);

  // With nothing saved on this device yet, a failed first sync leaves no day to show.
  const { status } = sync;
  if (
    !remote &&
    !day &&
    status !== "syncing" &&
    status !== "synced" &&
    error !== LOAD_ERRORS[status]
  ) {
    setError(LOAD_ERRORS[status]);
  }

  const { sync: syncNow } = sync;
  const refresh = useCallback(async () => {
    if (remote) await load(dateStr);
    else await syncNow();
  }, [remote, dateStr, load, syncNow]);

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

  const deleteLog = useCallback(
    async (domain: Domain, id: string) => {
      if (remote) {
        await sendJson(`/api/${domain}/${id}`, "DELETE", "Could not delete entry");
        await load(dateStr);
        return;
      }
      await removeEntry(db, domain, id);
      void syncNow();
    },
    [remote, db, dateStr, load, syncNow]
  );

  const createLog = useCallback(
    async (
      domain: Domain,
      body: unknown,
      noticeArg: string | ((res: CreateLogResponse) => string)
    ) => {
      let res: CreateLogResponse;
      if (remote) {
        res = await sendJson<CreateLogResponse>(
          `/api/${domain}`,
          "POST",
          "Could not save entry",
          body
        );
        await load(dateStr);
      } else {
        res = await saveEntry(db, domain, body);
        void syncNow();
      }
      const text = typeof noticeArg === "function" ? noticeArg(res) : noticeArg;
      notify(text, () => deleteLog(domain, res.log.id));
    },
    [remote, db, dateStr, load, syncNow, deleteLog, notify]
  );

  const updateUserName = useCallback((name: string) => {
    setCurrentUser((prev) => ({ ...prev, name }));
  }, []);

  const updateLog = useCallback(
    async (
      domain: Domain,
      id: string,
      body: unknown,
      noticeArg: string | ((res: CreateLogResponse) => string)
    ) => {
      let res: CreateLogResponse;
      if (remote) {
        res = await sendJson<CreateLogResponse>(
          `/api/${domain}/${id}`,
          "PATCH",
          "Could not save changes",
          body
        );
        await load(dateStr);
      } else {
        res = await saveEntry(db, domain, {
          ...(body as Record<string, unknown>),
          id,
        });
        void syncNow();
      }
      const text = typeof noticeArg === "function" ? noticeArg(res) : noticeArg;
      notify(text);
    },
    [remote, db, dateStr, load, syncNow, notify]
  );

  const savePreferences = useCallback(
    async (patch: Partial<Omit<UserPreferencesDto, "userId">>) => {
      if (remote) {
        await sendJson("/api/preferences", "PATCH", "Could not save settings", patch);
        await load(dateStr);
        return;
      }
      await saveOfflinePreferences(db, patch);
      void syncNow();
    },
    [remote, db, dateStr, load, syncNow]
  );

  const savePreset = useCallback(
    async (body: unknown) => {
      if (remote) {
        await sendJson("/api/water/presets", "POST", "Could not save preset", body);
        await load(dateStr);
        return;
      }
      await saveOfflinePreset(db, body);
      void syncNow();
    },
    [remote, db, dateStr, load, syncNow]
  );

  const deletePreset = useCallback(
    async (id: string) => {
      if (remote) {
        await sendJson(`/api/water/presets?id=${id}`, "DELETE", "Could not delete preset");
        await load(dateStr);
        return;
      }
      await removePreset(db, id);
      void syncNow();
    },
    [remote, db, dateStr, load, syncNow]
  );

  const deleteFavorite = useCallback(
    async (id: string) => {
      if (remote) {
        await sendJson(`/api/food/favorites?id=${id}`, "DELETE", "Could not remove favorite");
        await load(dateStr);
        return;
      }
      await removeFavorite(db, id);
      void syncNow();
    },
    [remote, db, dateStr, load, syncNow]
  );

  const saveTemplate = useCallback(
    async (body: unknown, id?: string) => {
      if (remote) {
        await sendJson(
          id ? `/api/exercise/templates/${id}` : "/api/exercise/templates",
          id ? "PATCH" : "POST",
          id ? "Could not update template" : "Could not create template",
          body
        );
        await load(dateStr);
        return;
      }
      await saveOfflineTemplate(db, body, id);
      void syncNow();
    },
    [remote, db, dateStr, load, syncNow]
  );

  const deleteTemplate = useCallback(
    async (id: string) => {
      if (remote) {
        await sendJson(
          `/api/exercise/templates/${id}`,
          "DELETE",
          "Could not delete template"
        );
        await load(dateStr);
        return;
      }
      await removeTemplate(db, id);
      void syncNow();
    },
    [remote, db, dateStr, load, syncNow]
  );

  const dismissNotice = useCallback(() => setNotice(null), []);

  const data = day?.data ?? null;
  const favorites = day?.favorites ?? NONE;
  const templates = day?.templates ?? NONE;

  const value = useMemo<DayContextValue>(
    () => ({
      user: currentUser,
      updateUserName,
      offlineDb: remote ? null : db,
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
      sync,
      logTimestamp,
      createLog,
      updateLog,
      deleteLog,
      savePreferences,
      savePreset,
      deletePreset,
      deleteFavorite,
      saveTemplate,
      deleteTemplate,
      notify,
      notifyError,
      notice,
      dismissNotice,
    }),
    [
      currentUser,
      updateUserName,
      remote,
      db,
      dateStr,
      data,
      favorites,
      templates,
      error,
      refresh,
      sync,
      logTimestamp,
      createLog,
      updateLog,
      deleteLog,
      savePreferences,
      savePreset,
      deletePreset,
      deleteFavorite,
      saveTemplate,
      deleteTemplate,
      notify,
      notifyError,
      notice,
      dismissNotice,
    ]
  );

  return <DayContext.Provider value={value}>{children}</DayContext.Provider>;
}
