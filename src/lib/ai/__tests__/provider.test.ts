import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AiProvider } from "@/lib/validators/ai";

const prefs = vi.hoisted(() => ({
  aiProvider: "gemini",
  encryptedAiApiKey: null as string | null,
}));

vi.mock("@/lib/user-defaults", () => ({
  ensureUserPreferences: async () => prefs,
}));

import { encryptSecret } from "../crypto";
import { estimateMeal, NoFoodFoundError, normalizeItem } from "../meal-service";
import { AiNotConfiguredError, AiUpstreamError } from "../provider";

const JPEG = "data:image/jpeg;base64,/9j/4AAQSkZJRg==";

const ITEM = {
  name: "Toast",
  calories: 120.4,
  proteinG: 4,
  carbsG: 22,
  fatG: 1.5,
  fiberG: 1,
  servingSize: 1,
  servingUnit: "slice",
  servings: 1,
  confidence: "high" as const,
  notes: null,
};

/** Wraps model text the way each provider's API returns it. */
function providerReply(provider: AiProvider, text: string) {
  if (provider === "gemini") {
    return {
      candidates: [
        { content: { role: "model", parts: [{ text }] }, finishReason: "STOP" },
      ],
      usageMetadata: { promptTokenCount: 1, candidatesTokenCount: 1, totalTokenCount: 2 },
    };
  }
  if (provider === "openai") {
    return {
      id: "resp_1",
      object: "response",
      created_at: 1,
      model: "test",
      status: "completed",
      output: [
        {
          type: "message",
          id: "msg_1",
          role: "assistant",
          status: "completed",
          content: [{ type: "output_text", text, annotations: [] }],
        },
      ],
      usage: { input_tokens: 1, output_tokens: 1, total_tokens: 2 },
    };
  }
  return {
    id: "msg_1",
    type: "message",
    role: "assistant",
    model: "test",
    content: [{ type: "text", text }],
    stop_reason: "end_turn",
    stop_sequence: null,
    usage: { input_tokens: 1, output_tokens: 1 },
  };
}

function stubFetch(body: unknown, status = 200) {
  const mock = vi.fn<typeof fetch>(
    async () =>
      new Response(JSON.stringify(body), {
        status,
        headers: { "Content-Type": "application/json" },
      })
  );
  vi.stubGlobal("fetch", mock);
  return mock;
}

describe("AI provider adapter", () => {
  beforeEach(() => {
    vi.stubEnv("AI_KEY_ENCRYPTION_SECRET", "unit-test-secret-for-byok-keys-32ch");
    for (const name of ["GEMINI", "OPENAI", "ANTHROPIC"]) {
      vi.stubEnv(`${name}_MODEL`, "");
    }
    prefs.aiProvider = "gemini";
    prefs.encryptedAiApiKey = null;
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it.each([
    ["gemini", "generativelanguage.googleapis.com"],
    ["openai", "api.openai.com"],
    ["anthropic", "api.anthropic.com"],
  ] as const)("sends text, photo, and the user's key to %s", async (provider, host) => {
    prefs.aiProvider = provider;
    prefs.encryptedAiApiKey = encryptSecret("user-key-123456");
    const fetchMock = stubFetch(
      providerReply(provider, JSON.stringify({ mealType: "breakfast", items: [ITEM] }))
    );

    const estimate = await estimateMeal("u1", { text: "a slice of toast", imageDataUrl: JPEG });

    expect(estimate).toMatchObject({ provider, mealType: "breakfast", photoUrl: null });
    expect(estimate.items[0]).toMatchObject({ name: "Toast", calories: 120 });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(new URL(String(url)).host).toBe(host);
    expect(JSON.stringify([...new Headers(init?.headers).entries()])).toContain(
      "user-key-123456"
    );
    const sent = String(init?.body);
    expect(sent).toContain("a slice of toast");
    expect(sent).toContain("/9j/4AAQSkZJRg==");
    expect(sent).toContain("You estimate nutrition facts");
    expect(sent).toContain("fiberG");
  });

  it("needs the user's own key and ignores server keys", async () => {
    vi.stubEnv("GEMINI_API_KEY", "server-key");
    const fetchMock = stubFetch({});
    await expect(estimateMeal("u1", { text: "toast" })).rejects.toBeInstanceOf(
      AiNotConfiguredError
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("reports a rejected key and an empty estimate", async () => {
    prefs.encryptedAiApiKey = encryptSecret("user-key-123456");
    stubFetch({ error: { code: 403, message: "denied", status: "PERMISSION_DENIED" } }, 403);
    const rejected = estimateMeal("u1", { text: "toast" });
    await expect(rejected).rejects.toBeInstanceOf(AiUpstreamError);
    await expect(rejected).rejects.toThrow("Gemini rejected the API key");

    stubFetch(providerReply("gemini", JSON.stringify({ mealType: null, items: [] })));
    await expect(estimateMeal("u1", { text: "a chair" })).rejects.toBeInstanceOf(
      NoFoodFoundError
    );
  });

  it("clamps model values to food entry limits", () => {
    expect(
      normalizeItem({
        ...ITEM,
        name: "x".repeat(200),
        calories: -5,
        servingSize: 0.001,
        servings: 0,
      })
    ).toMatchObject({ name: "x".repeat(120), calories: 0, servingSize: null, servings: 1 });
  });
});
