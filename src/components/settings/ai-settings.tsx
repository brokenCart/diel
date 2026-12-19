"use client";

import { useEffect, useState } from "react";
import { messageOf, sendJson } from "@/lib/api-client";
import type { AiProvider, AiSettingsDto } from "@/lib/types";
import { useDay } from "@/components/day/day-provider";
import { SheetForm } from "@/components/log/sheet-form";
import { Button } from "@/components/ui/button";
import { FieldRow, Group, ValueRow } from "@/components/ui/form";
import { Reveal } from "@/components/ui/motion";
import { SelectRow } from "@/components/ui/select";
import { Sheet } from "@/components/ui/sheet";

const PROVIDER_OPTIONS = [
  { value: "gemini", label: "Gemini" },
  { value: "openai", label: "OpenAI" },
  { value: "anthropic", label: "Anthropic" },
] as const satisfies readonly { value: AiProvider; label: string }[];

const PROVIDER_LABELS: Record<AiProvider, string> = {
  gemini: "Gemini",
  openai: "OpenAI",
  anthropic: "Anthropic",
};

function ApiKeyForm({
  settings,
  onSaved,
  onDone,
}: {
  settings: AiSettingsDto;
  onSaved: (next: AiSettingsDto) => void;
  onDone: () => void;
}) {
  const { notify, notifyError } = useDay();
  const [apiKey, setApiKey] = useState("");
  const [removing, setRemoving] = useState(false);

  async function saveKey() {
    const trimmed = apiKey.trim();
    if (trimmed.length < 10) throw new Error("Enter a valid API key");
    const next = await sendJson<AiSettingsDto>(
      "/api/ai/settings",
      "PATCH",
      "Could not save API key",
      { apiKey: trimmed }
    );
    onSaved(next);
    notify("API key saved");
    onDone();
  }

  async function removeKey() {
    setRemoving(true);
    try {
      const next = await sendJson<AiSettingsDto>(
        "/api/ai/settings",
        "PATCH",
        "Could not remove API key",
        { apiKey: null }
      );
      onSaved(next);
      notify("API key removed");
      onDone();
    } catch (err) {
      notifyError(messageOf(err, "Could not remove API key"));
      setRemoving(false);
    }
  }

  return (
    <SheetForm
      submitLabel="Save key"
      onSubmit={saveKey}
      hideSubmit={!settings.canStoreByokKey}
    >
      <p className="text-sub text-secondary">
        AI features run on your own {PROVIDER_LABELS[settings.aiProvider]} key, and{" "}
        {PROVIDER_LABELS[settings.aiProvider]} bills you directly. The key is encrypted
        on the server and never sent back to the browser.
      </p>
      {settings.canStoreByokKey ? (
        <Group>
          <FieldRow
            id="ai-api-key"
            label="API key"
            type="password"
            autoComplete="off"
            spellCheck={false}
            required
            minLength={10}
            maxLength={512}
            placeholder={settings.hasAiApiKey ? "Enter new key to replace" : "Paste key"}
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
          />
        </Group>
      ) : (
        <p className="rounded-2xl bg-group px-4 py-3 text-sub text-secondary">
          Server encryption is not configured. Set{" "}
          <span className="font-mono text-foot">AI_KEY_ENCRYPTION_SECRET</span> on
          the server to save personal keys.
        </p>
      )}
      {settings.hasAiApiKey ? (
        <Button
          variant="quiet"
          size="lg"
          disabled={removing}
          onClick={() => void removeKey()}
          className="w-full text-destructive"
        >
          {removing ? "Removing" : "Remove key"}
        </Button>
      ) : null}
    </SheetForm>
  );
}

export function AiSettings() {
  const { notify, notifyError } = useDay();
  const [settings, setSettings] = useState<AiSettingsDto | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [updatingProvider, setUpdatingProvider] = useState(false);
  const [keySheetOpen, setKeySheetOpen] = useState(false);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const res = await fetch("/api/ai/settings", { cache: "no-store" });
        if (!res.ok) {
          const body = (await res.json().catch(() => ({}))) as { error?: string };
          if (active) setLoadError(body.error || "Could not load AI settings");
          return;
        }
        const body = (await res.json()) as AiSettingsDto;
        if (active) {
          setSettings(body);
          setLoadError(null);
        }
      } catch {
        if (active) setLoadError("AI settings are unavailable offline.");
      }
    })();
    return () => {
      active = false;
    };
  }, [reloadKey]);

  if (loadError) {
    return (
      <Group title="AI" headingLevel="h2" className="bg-surface">
        <div className="flex items-center justify-between gap-3 px-4 py-3">
          <p className="text-sub text-secondary">{loadError}</p>
          <Button
            variant="quiet"
            onClick={() => {
              setLoadError(null);
              setReloadKey((key) => key + 1);
            }}
            className="h-8 shrink-0 px-3 text-sub"
          >
            Retry
          </Button>
        </div>
      </Group>
    );
  }
  if (!settings) return null;

  async function updateProvider(nextProvider: AiProvider) {
    if (!settings || updatingProvider || nextProvider === settings.aiProvider) return;
    setUpdatingProvider(true);
    try {
      const updated = await sendJson<AiSettingsDto>(
        "/api/ai/settings",
        "PATCH",
        "Could not update AI provider",
        { aiProvider: nextProvider }
      );
      setSettings(updated);
      notify(
        settings.hasAiApiKey
          ? `${PROVIDER_LABELS[settings.aiProvider]} key removed`
          : "Saved"
      );
    } catch (err) {
      notifyError(messageOf(err, "Could not update AI provider"));
    } finally {
      setUpdatingProvider(false);
    }
  }

  const keyStatus = updatingProvider
    ? "Updating"
    : settings.hasAiApiKey
      ? "Saved"
      : "Not set";

  return (
    <Reveal>
      <Group
        title="AI"
        headingLevel="h2"
        className="bg-surface"
        footer="AI features need your own API key. Changing provider removes the saved key."
      >
        <SelectRow<AiProvider>
          label="Provider"
          options={PROVIDER_OPTIONS}
          value={settings.aiProvider}
          onChange={(next) => void updateProvider(next)}
        />
        <ValueRow
          label="API key"
          value={keyStatus}
          onClick={() => {
            if (!updatingProvider) setKeySheetOpen(true);
          }}
        />
      </Group>

      <Sheet
        open={keySheetOpen}
        onClose={() => setKeySheetOpen(false)}
        title="AI API key"
      >
        {keySheetOpen ? (
          <ApiKeyForm
            settings={settings}
            onSaved={setSettings}
            onDone={() => setKeySheetOpen(false)}
          />
        ) : null}
      </Sheet>
    </Reveal>
  );
}
