"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { messageOf, sendJson } from "@/lib/api-client";
import { authClient } from "@/lib/auth-client";
import { clearDevice } from "@/lib/offline/clear-device";
import type { UnitSystem } from "@/lib/health/units";
import type { UserPreferencesDto } from "@/lib/types";
import { useDay } from "@/components/day/day-provider";
import { formatTime } from "@/components/day/entries";
import { Avatar } from "@/components/day/screen-header";
import { SheetForm } from "@/components/log/sheet-form";
import { ErrorNote } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { FieldRow, Group, Segmented, SwitchRow } from "@/components/ui/form";
import { CaretRight } from "@/components/ui/icons";
import { Collapsible, FlowItem, PageTransition } from "@/components/ui/motion";
import { Sheet } from "@/components/ui/sheet";
import { ThemeControl } from "@/components/ui/theme-control";
import { AiSettings } from "./ai-settings";
import { Goals, type PreferencesPatch, type SavePreferences } from "./goals";
import { ImportRow, ImportSheet } from "./import-data";
import { Reminders } from "./reminders";
import { TimezoneRow } from "./timezone-row";

const UNIT_OPTIONS = [
  { value: "metric", label: "Metric" },
  { value: "imperial", label: "Imperial" },
] as const;

function ControlRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-h-14 items-center justify-between gap-4 px-4 py-2">
      <span className="shrink-0 text-headline">{label}</span>
      <div className="w-56 min-w-0">{children}</div>
    </div>
  );
}

/** Clears this browser, then loads the sign-in page fresh so no state is left. */
async function leaveDevice(userId: string) {
  await clearDevice(userId);
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination
  window.location.assign("/login");
}

function DeleteAccountForm({
  onCancel,
  onDeletingChange,
}: {
  onCancel: () => void;
  onDeletingChange: (deleting: boolean) => void;
}) {
  const { user } = useDay();
  const [confirmation, setConfirmation] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastError, setLastError] = useState<string | null>(null);
  if (error && error !== lastError) setLastError(error);

  async function handleDelete() {
    setDeleting(true);
    onDeletingChange(true);
    setError(null);
    try {
      await sendJson("/api/account", "DELETE", "Could not delete account");
      await leaveDevice(user.id);
    } catch (err) {
      setError(messageOf(err, "Could not delete account"));
      setDeleting(false);
      onDeletingChange(false);
    }
  }

  return (
    <form
      noValidate
      className="space-y-5 px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-1"
      onSubmit={(e) => {
        e.preventDefault();
        if (confirmation === "DELETE" && !deleting) void handleDelete();
      }}
    >
      <p className="text-sub text-secondary">
        This permanently deletes your account and every water, food, exercise, and
        sleep entry. It cannot be undone.
      </p>
      <Group>
        <FieldRow
          id="delete-confirm"
          label="Type DELETE"
          autoComplete="off"
          autoCapitalize="characters"
          value={confirmation}
          onChange={(e) => setConfirmation(e.target.value)}
        />
      </Group>
      <Collapsible open={Boolean(error)}>
        <div>{lastError ? <ErrorNote>{lastError}</ErrorNote> : null}</div>
      </Collapsible>
      <div className="grid grid-cols-2 gap-3">
        <Button variant="quiet" size="lg" disabled={deleting} onClick={onCancel}>
          Cancel
        </Button>
        <Button
          type="submit"
          variant="destructive"
          size="lg"
          disabled={confirmation !== "DELETE" || deleting}
        >
          {deleting ? "Deleting" : "Delete"}
        </Button>
      </div>
    </form>
  );
}

function ExportRow({ format }: { format: "json" | "csv" }) {
  const { sync, notifyError } = useDay();
  const [exporting, setExporting] = useState(false);

  async function download() {
    if (exporting) return;
    setExporting(true);
    try {
      await sync.flush().catch(() => undefined);
      const res = await fetch(`/api/export?format=${format}`, { cache: "no-store" });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error || `Could not export ${format.toUpperCase()}`);
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      const match = /filename="([^"]+)"/.exec(
        res.headers.get("Content-Disposition") ?? ""
      );
      link.href = url;
      link.download = match?.[1] ?? `diel-export.${format}`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      notifyError(
        messageOf(err, `Could not export ${format.toUpperCase()}. Check your connection.`)
      );
    } finally {
      setExporting(false);
    }
  }

  return (
    <button
      type="button"
      onClick={() => void download()}
      disabled={exporting}
      className="group flex h-12 w-full items-center justify-between px-4 text-headline transition-colors duration-150 hover:bg-fill/60 active:bg-fill disabled:opacity-50"
    >
      <span>
        {exporting
          ? `Exporting ${format.toUpperCase()}`
          : `Export ${format.toUpperCase()}`}
      </span>
      <CaretRight
        weight="bold"
        className="size-4 text-secondary transition-transform duration-200 ease-ios group-hover:translate-x-0.5"
        aria-hidden="true"
      />
    </button>
  );
}

function SyncRow() {
  const { sync, todayStr } = useDay();
  const { enabled, status, pending, lastSyncedAt } = sync;
  const syncing = status === "syncing";
  const syncedToday =
    lastSyncedAt !== null &&
    new Date(lastSyncedAt).toLocaleDateString("en-CA") === todayStr;
  const detail =
    pending > 0
      ? `${pending} waiting to sync`
      : lastSyncedAt
        ? `Synced ${
            syncedToday
              ? formatTime(lastSyncedAt)
              : new Date(lastSyncedAt).toLocaleDateString("en-US", {
                  month: "short",
                  day: "numeric",
                })
          }`
        : "Not synced yet";
  if (!enabled) return null;

  return (
    <div className="flex min-h-14 items-center justify-between gap-4 px-4 py-2">
      <div className="min-w-0">
        <p className="text-headline">Sync</p>
        <p aria-live="polite" className="text-foot tabular-nums text-secondary">
          {detail}
        </p>
      </div>
      <Button
        variant="quiet"
        onClick={() => void sync.sync()}
        disabled={syncing}
        className="h-9"
      >
        {syncing ? "Syncing" : "Sync now"}
      </Button>
    </div>
  );
}

function DisplayPreferences({
  prefs,
  save,
}: {
  prefs: UserPreferencesDto;
  save: SavePreferences;
}) {
  const { unitSystem } = prefs;
  return (
    <Group title="Display" headingLevel="h2" className="bg-surface">
      <ControlRow label="Theme">
        <ThemeControl />
      </ControlRow>
      <ControlRow label="Units">
        <Segmented<UnitSystem>
          ariaLabel="Units"
          options={UNIT_OPTIONS}
          value={unitSystem}
          onChange={(next) => {
            if (next !== unitSystem) void save({ unitSystem: next });
          }}
        />
      </ControlRow>
      <TimezoneRow
        value={prefs.timezone}
        onChange={(timezone) => void save({ timezone })}
      />
    </Group>
  );
}

function EditProfileForm({ onDone }: { onDone: () => void }) {
  const router = useRouter();
  const { user, updateUserName, notify } = useDay();
  const [name, setName] = useState(user.name);

  async function submit() {
    const trimmed = name.trim();
    if (!trimmed) throw new Error("Enter your name");
    const { error: authError } = await authClient.updateUser({ name: trimmed });
    if (authError) {
      throw new Error(authError.message || "Could not update profile");
    }
    updateUserName(trimmed);
    router.refresh();
    notify("Profile updated");
    onDone();
  }

  return (
    <SheetForm submitLabel="Save name" onSubmit={submit}>
      <Group>
        <FieldRow
          id="profile-name"
          label="Name"
          autoComplete="name"
          required
          pattern=".*\S.*"
          maxLength={80}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <div className="flex min-h-12 items-center justify-between gap-4 px-4 py-2">
          <span className="shrink-0 text-headline">Email</span>
          <span className="truncate text-headline text-secondary">{user.email}</span>
        </div>
      </Group>
    </SheetForm>
  );
}

function ChangePasswordForm({ onDone }: { onDone: () => void }) {
  const { notify } = useDay();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [revokeOtherSessions, setRevokeOtherSessions] = useState(true);

  async function submit() {
    if (newPassword !== confirmPassword) {
      throw new Error("Passwords do not match");
    }
    if (newPassword === currentPassword) {
      throw new Error("New password must be different");
    }
    const { error: authError } = await authClient.changePassword({
      currentPassword,
      newPassword,
      revokeOtherSessions,
    });
    if (authError) {
      throw new Error(authError.message || "Could not update password");
    }
    notify("Password updated");
    onDone();
  }

  return (
    <SheetForm submitLabel="Update password" onSubmit={submit}>
      <Group>
        <FieldRow
          id="current-password"
          label="Current"
          type="password"
          autoComplete="current-password"
          required
          value={currentPassword}
          onChange={(e) => setCurrentPassword(e.target.value)}
        />
        <FieldRow
          id="new-password"
          label="New"
          type="password"
          autoComplete="new-password"
          required
          minLength={8}
          placeholder="8+ characters"
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
        />
        <FieldRow
          id="confirm-password"
          label="Confirm"
          type="password"
          autoComplete="new-password"
          required
          minLength={8}
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
        />
      </Group>
      <Group>
        <SwitchRow
          label="Sign out other devices"
          checked={revokeOtherSessions}
          onChange={setRevokeOtherSessions}
        />
      </Group>
    </SheetForm>
  );
}

export function SettingsScreen() {
  const { user, data, error, refresh, savePreferences, notify, notifyError, sync } =
    useDay();
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [editingProfile, setEditingProfile] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);
  const [importing, setImporting] = useState(false);
  const [hasPassword, setHasPassword] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  // Entries that signing out would lose. Kept while the sheet closes.
  const [unsynced, setUnsynced] = useState({ open: false, count: 0 });
  const [lastError, setLastError] = useState<string | null>(null);
  if (error && error !== lastError) setLastError(error);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const res = await fetch("/api/account", { cache: "no-store" });
        if (!res.ok) return;
        const body = (await res.json()) as { hasPassword?: boolean };
        if (active) setHasPassword(Boolean(body.hasPassword));
      } catch {
        // Offline or unavailable: keep password row hidden without surfacing an error.
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  async function save(patch: PreferencesPatch): Promise<boolean> {
    try {
      await savePreferences(patch);
      notify("Saved");
      return true;
    } catch (err) {
      notifyError(messageOf(err, "Could not save settings"));
      return false;
    }
  }

  async function signOut() {
    setSigningOut(true);
    try {
      const { error: authError } = await authClient.signOut();
      if (authError) throw new Error(authError.message);
      await leaveDevice(user.id);
    } catch {
      notifyError("Could not sign out. Check your connection.");
      setSigningOut(false);
    }
  }

  async function handleSignOut() {
    setSigningOut(true);
    const count = await sync.flush().catch(() => 0);
    if (count > 0) {
      setUnsynced({ open: true, count });
      setSigningOut(false);
      return;
    }
    await signOut();
  }

  return (
    <PageTransition>
      <div className="mx-auto w-full max-w-2xl space-y-6 lg:max-w-none xl:space-y-8">
        <header
          className="flow-item grid grid-cols-1 gap-4 lg:grid-cols-2 lg:items-center xl:grid-cols-3 xl:gap-5"
          style={{ "--flow-index": 0 } as CSSProperties}
        >
          <h1 className="text-large font-bold xl:col-span-2">Settings</h1>
          <button
            type="button"
            onClick={() => setEditingProfile(true)}
            aria-label="Edit profile"
            className="group flex w-full items-center gap-3.5 rounded-card bg-surface p-4 text-left transition-colors duration-150 hover:bg-surface/90 active:bg-fill/40 lg:p-3"
          >
            <Avatar name={user.name || user.email} className="size-12 text-title" />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-headline font-semibold">
                {user.name || user.email}
              </span>
              <span className="block truncate text-sub text-secondary">{user.email}</span>
            </span>
            <CaretRight
              weight="bold"
              className="size-4 shrink-0 text-secondary transition-transform duration-200 ease-ios group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </button>
        </header>
        <Collapsible open={Boolean(error)}>
          <div>
            {lastError ? (
              <ErrorNote onRetry={data ? undefined : refresh}>{lastError}</ErrorNote>
            ) : null}
          </div>
        </Collapsible>

        {data ? (
          <Goals prefs={data.preferences} save={save} />
        ) : error ? null : (
          <div
            aria-busy="true"
            aria-label="Loading goals"
            className="grid grid-cols-1 gap-3 lg:grid-cols-2 lg:gap-4 xl:grid-cols-3 xl:gap-5"
          >
            <div className="h-72 animate-pulse rounded-card bg-fill" />
            <div className="h-72 animate-pulse rounded-card bg-fill" />
            <div className="h-72 animate-pulse rounded-card bg-fill max-xl:hidden" />
          </div>
        )}

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 lg:items-start lg:gap-x-4 xl:grid-cols-3 xl:gap-5">
          {data ? (
            <>
              <FlowItem index={4}>
                <Reminders prefs={data.preferences} />
              </FlowItem>
              <FlowItem index={5} className="grid grid-cols-1 gap-6">
                <DisplayPreferences prefs={data.preferences} save={save} />
                <AiSettings />
              </FlowItem>
            </>
          ) : error ? null : (
            <>
              <div className="h-80 animate-pulse rounded-2xl bg-fill" />
              <div className="h-80 animate-pulse rounded-2xl bg-fill" />
            </>
          )}

          <FlowItem
            index={6}
            className="grid grid-cols-1 gap-6 lg:col-span-2 lg:grid-cols-2 lg:items-start lg:gap-x-4 xl:col-span-1 xl:grid-cols-1"
          >
            <Group title="Your data" headingLevel="h2" className="bg-surface">
              <SyncRow />
              <ImportRow onClick={() => setImporting(true)} />
              <ExportRow format="csv" />
              <ExportRow format="json" />
            </Group>
            <Group title="Account" headingLevel="h2" className="bg-surface">
              {hasPassword ? (
                <button
                  type="button"
                  onClick={() => setChangingPassword(true)}
                  className="group flex h-12 w-full items-center justify-between px-4 text-headline transition-colors duration-150 hover:bg-fill/60 active:bg-fill"
                >
                  Change password
                  <CaretRight
                    weight="bold"
                    className="size-4 text-secondary transition-transform duration-200 ease-ios group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </button>
              ) : null}
              <button
                type="button"
                onClick={handleSignOut}
                disabled={signingOut}
                className="flex h-12 w-full items-center px-4 text-headline transition-colors duration-150 hover:bg-fill/60 active:bg-fill disabled:opacity-50"
              >
                {signingOut ? "Signing out" : "Sign out"}
              </button>
              <button
                type="button"
                onClick={() => setConfirmingDelete(true)}
                className="flex h-12 w-full items-center px-4 text-headline text-destructive transition-colors duration-150 hover:bg-fill/60 active:bg-fill"
              >
                Delete account
              </button>
            </Group>
          </FlowItem>
        </div>

        <Sheet
          open={unsynced.open}
          onClose={() => setUnsynced((prev) => ({ ...prev, open: false }))}
          title="Sign out"
        >
          <div className="space-y-5 px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-1">
            <p className="text-sub text-secondary">
              {unsynced.count} {unsynced.count === 1 ? "entry has" : "entries have"} not
              synced. Signing out deletes {unsynced.count === 1 ? "it" : "them"} from this
              device.
            </p>
            <div className="grid grid-cols-2 gap-3">
              <Button
                variant="quiet"
                size="lg"
                onClick={() => setUnsynced((prev) => ({ ...prev, open: false }))}
              >
                Cancel
              </Button>
              <Button
                variant="destructive"
                size="lg"
                disabled={signingOut}
                onClick={() => {
                  setUnsynced((prev) => ({ ...prev, open: false }));
                  void signOut();
                }}
              >
                Sign out
              </Button>
            </div>
          </div>
        </Sheet>

        <ImportSheet open={importing} onClose={() => setImporting(false)} />

        <Sheet
          open={editingProfile}
          onClose={() => setEditingProfile(false)}
          title="Edit profile"
        >
          {editingProfile ? (
            <EditProfileForm onDone={() => setEditingProfile(false)} />
          ) : null}
        </Sheet>

        <Sheet
          open={changingPassword}
          onClose={() => setChangingPassword(false)}
          title="Change password"
        >
          {changingPassword ? (
            <ChangePasswordForm onDone={() => setChangingPassword(false)} />
          ) : null}
        </Sheet>

        <Sheet
          open={confirmingDelete}
          onClose={() => {
            if (!deletingAccount) setConfirmingDelete(false);
          }}
          title="Delete account"
        >
          {confirmingDelete ? (
            <DeleteAccountForm
              onCancel={() => setConfirmingDelete(false)}
              onDeletingChange={setDeletingAccount}
            />
          ) : null}
        </Sheet>
      </div>
    </PageTransition>
  );
}
