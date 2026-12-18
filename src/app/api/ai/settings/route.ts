import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { userPreferences } from "@/db/schema";
import { encryptSecret, isByokEncryptionConfigured } from "@/lib/ai/crypto";
import { normalizeAiProvider } from "@/lib/ai/provider";
import { parseJsonBody, validationErrorResponse } from "@/lib/api-utils";
import { requireApiSession } from "@/lib/session";
import { isObjectStorageConfigured } from "@/lib/storage";
import type { AiSettingsDto } from "@/lib/types";
import { ensureUserPreferences } from "@/lib/user-defaults";
import { updateAiSettingsSchema } from "@/lib/validators/ai";

export const dynamic = "force-dynamic";

function toAiSettingsDto(prefs: typeof userPreferences.$inferSelect): AiSettingsDto {
  return {
    aiProvider: normalizeAiProvider(prefs.aiProvider),
    hasAiApiKey: Boolean(prefs.encryptedAiApiKey),
    storageConfigured: isObjectStorageConfigured(),
    canStoreByokKey: isByokEncryptionConfigured(),
  };
}

export async function GET() {
  const { session, errorResponse } = await requireApiSession();
  if (errorResponse) return errorResponse;

  const prefs = await ensureUserPreferences(session.user.id);
  return NextResponse.json(toAiSettingsDto(prefs));
}

export async function PATCH(request: Request) {
  const { session, errorResponse } = await requireApiSession();
  if (errorResponse) return errorResponse;

  const body = await parseJsonBody(request);
  if (!body) {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = updateAiSettingsSchema.safeParse(body);
  if (!parsed.success) {
    return validationErrorResponse(parsed.error);
  }

  const current = await ensureUserPreferences(session.user.id);

  const patch: Partial<typeof userPreferences.$inferInsert> = {
    updatedAt: new Date(),
  };

  if (parsed.data.aiProvider !== undefined) {
    patch.aiProvider = parsed.data.aiProvider;
    // The stored key belongs to the old provider. Never send it to the new one.
    if (parsed.data.aiProvider !== normalizeAiProvider(current.aiProvider)) {
      patch.encryptedAiApiKey = null;
    }
  }

  if (parsed.data.apiKey !== undefined) {
    if (parsed.data.apiKey === null) {
      patch.encryptedAiApiKey = null;
    } else {
      if (!isByokEncryptionConfigured()) {
        return NextResponse.json(
          {
            error:
              "Key encryption is not configured on this server. Set AI_KEY_ENCRYPTION_SECRET.",
          },
          { status: 503 }
        );
      }
      patch.encryptedAiApiKey = encryptSecret(parsed.data.apiKey);
    }
  }

  const [updated] = await db
    .update(userPreferences)
    .set(patch)
    .where(eq(userPreferences.userId, session.user.id))
    .returning();

  return NextResponse.json(toAiSettingsDto(updated));
}
