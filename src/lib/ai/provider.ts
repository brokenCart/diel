import { createAnthropic } from "@ai-sdk/anthropic";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { createOpenAI } from "@ai-sdk/openai";
import {
  APICallError,
  generateText,
  NoObjectGeneratedError,
  Output,
  RetryError,
  type LanguageModel,
  type ModelMessage,
} from "ai";
import type { z } from "zod";
import { ensureUserPreferences } from "@/lib/user-defaults";
import { AI_PROVIDERS, type AiProvider } from "@/lib/validators/ai";
import { decryptSecret } from "./crypto";

export const AI_PROVIDER_LABELS: Record<AiProvider, string> = {
  gemini: "Gemini",
  openai: "OpenAI",
  anthropic: "Anthropic",
};

const DEFAULT_MODELS: Record<AiProvider, string> = {
  gemini: "gemini-3.5-flash-lite",
  openai: "gpt-6-luna",
  anthropic: "claude-haiku-5-5",
};

const REQUEST_TIMEOUT_MS = 60_000;
/** Reasoning tokens count toward this limit, so leave room beyond the JSON itself. */
const MAX_OUTPUT_TOKENS = 8_000;

export class AiNotConfiguredError extends Error {
  constructor(message = "Configure an AI API key in Settings to use this feature") {
    super(message);
    this.name = "AiNotConfiguredError";
  }
}

export class AiUpstreamError extends Error {
  constructor(message = "The AI provider could not complete this request") {
    super(message);
    this.name = "AiUpstreamError";
  }
}

export function normalizeAiProvider(value: string | null | undefined): AiProvider {
  if (value && (AI_PROVIDERS as readonly string[]).includes(value)) {
    return value as AiProvider;
  }
  return "gemini";
}

function getModelId(provider: AiProvider): string {
  const override =
    provider === "gemini"
      ? process.env.GEMINI_MODEL
      : provider === "openai"
        ? process.env.OPENAI_MODEL
        : process.env.ANTHROPIC_MODEL;
  return override?.trim() || DEFAULT_MODELS[provider];
}

function buildLanguageModel(provider: AiProvider, apiKey: string): LanguageModel {
  const modelId = getModelId(provider);
  switch (provider) {
    case "gemini":
      return createGoogleGenerativeAI({ apiKey })(modelId);
    case "openai":
      return createOpenAI({ apiKey })(modelId);
    case "anthropic":
      return createAnthropic({ apiKey })(modelId);
  }
}

/** Reads the user's own key. There is no server key, so usage is always billed to the user. */
async function resolveUserAiConfig(
  userId: string
): Promise<{ provider: AiProvider; apiKey: string }> {
  const prefs = await ensureUserPreferences(userId);
  const provider = normalizeAiProvider(prefs.aiProvider);

  if (!prefs.encryptedAiApiKey) {
    throw new AiNotConfiguredError(
      `Add your ${AI_PROVIDER_LABELS[provider]} API key in Settings to use AI features.`
    );
  }

  try {
    return { provider, apiKey: decryptSecret(prefs.encryptedAiApiKey) };
  } catch {
    throw new AiNotConfiguredError(
      "Stored AI API key could not be read. Re-enter it in Settings."
    );
  }
}

/** Turns a provider failure into a message that says what to do next. */
function describeUpstreamError(err: unknown, provider: AiProvider): string {
  const label = AI_PROVIDER_LABELS[provider];
  const cause = RetryError.isInstance(err) ? err.lastError : err;
  if (cause instanceof Error && cause.name === "TimeoutError") {
    return `${label} took too long to respond. Try again.`;
  }
  if (NoObjectGeneratedError.isInstance(cause)) {
    return `${label} returned an unexpected response. Try again.`;
  }
  if (APICallError.isInstance(cause)) {
    if (cause.statusCode === 401 || cause.statusCode === 403) {
      return `${label} rejected the API key. Check it in Settings.`;
    }
    if (cause.statusCode === 429) {
      return `${label} rate limit or quota reached. Try again later.`;
    }
  }
  return `${label} could not process this request. Check your API key and try again.`;
}

export async function generateStructured<T>(params: {
  userId: string;
  schema: z.ZodType<T>;
  system: string;
  messages: ModelMessage[];
}): Promise<{ provider: AiProvider; output: T }> {
  const config = await resolveUserAiConfig(params.userId);
  const model = buildLanguageModel(config.provider, config.apiKey);

  try {
    const result = await generateText({
      model,
      output: Output.object({ schema: params.schema }),
      instructions: params.system,
      messages: params.messages,
      maxOutputTokens: MAX_OUTPUT_TOKENS,
      abortSignal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });

    if (result.output === undefined || result.output === null) {
      throw new AiUpstreamError("AI provider returned an empty response");
    }

    return {
      provider: config.provider,
      output: result.output,
    };
  } catch (err) {
    if (err instanceof AiNotConfiguredError || err instanceof AiUpstreamError) {
      throw err;
    }
    throw new AiUpstreamError(describeUpstreamError(err, config.provider));
  }
}
