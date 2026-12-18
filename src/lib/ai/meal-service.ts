import type { UserContent } from "ai";
import {
  buildMealEstimationSystemPrompt,
  sanitizeCoachText,
} from "@/lib/health/coach";
import {
  isObjectStorageConfigured,
  parseImageDataUrl,
  uploadMealPhoto,
} from "@/lib/storage";
import type { AiMealEstimateItemDto, AiMealEstimateResponseDto } from "@/lib/types";
import { aiMealEstimateOutputSchema } from "@/lib/validators/ai";
import { generateStructured } from "./provider";

const MAX_ITEMS = 12;

export class NoFoodFoundError extends Error {
  constructor(message = "No food found. Add more detail or try another photo.") {
    super(message);
    this.name = "NoFoodFoundError";
  }
}

function roundTwo(value: number): number {
  return Math.round(value * 100) / 100;
}

function roundOne(value: number): number {
  return Math.max(0, Math.round(value * 10) / 10);
}

/** Clamps model output to the limits that food entries accept. */
export function normalizeItem(item: AiMealEstimateItemDto): AiMealEstimateItemDto {
  const servingSize = item.servingSize === null ? 0 : roundTwo(item.servingSize);
  const servings = roundTwo(item.servings);
  return {
    name: sanitizeCoachText(item.name).slice(0, 120),
    calories: Math.max(0, Math.min(20000, Math.round(item.calories))),
    proteinG: Math.min(2000, roundOne(item.proteinG)),
    carbsG: Math.min(2000, roundOne(item.carbsG)),
    fatG: Math.min(2000, roundOne(item.fatG)),
    fiberG: Math.min(500, roundOne(item.fiberG)),
    servingSize: servingSize > 0 ? Math.min(10000, servingSize) : null,
    servingUnit: item.servingUnit ? sanitizeCoachText(item.servingUnit).slice(0, 30) : null,
    servings: servings > 0 ? Math.min(100, servings) : 1,
    confidence: item.confidence,
    notes: item.notes ? sanitizeCoachText(item.notes).slice(0, 240) : null,
  };
}

export async function estimateMeal(
  userId: string,
  input: {
    text?: string;
    imageDataUrl?: string;
    mealType?: string;
    savePhoto?: boolean;
  }
): Promise<AiMealEstimateResponseDto> {
  const parsedImage = input.imageDataUrl?.trim()
    ? parseImageDataUrl(input.imageDataUrl)
    : null;

  const content: UserContent = [];
  const promptParts: string[] = [];
  if (input.mealType) {
    promptParts.push(`Meal type hint: ${input.mealType}.`);
  }
  if (input.text?.trim()) {
    promptParts.push(`Meal description: ${input.text.trim()}`);
  } else if (parsedImage) {
    promptParts.push("Estimate the foods and portion sizes visible in this meal photo.");
  }

  content.push({ type: "text", text: promptParts.join("\n") });
  if (parsedImage) {
    content.push({
      type: "file",
      mediaType: parsedImage.mimeType,
      data: { type: "data", data: parsedImage.bytes },
    });
  }

  const { provider, output } = await generateStructured({
    userId,
    schema: aiMealEstimateOutputSchema,
    system: buildMealEstimationSystemPrompt(),
    messages: [{ role: "user", content }],
  });

  const items = output.items
    .slice(0, MAX_ITEMS)
    .map(normalizeItem)
    .filter((item) => item.name.length > 0);
  if (items.length === 0) {
    throw new NoFoodFoundError();
  }

  // Upload only after a usable estimate, so failed attempts leave no files behind.
  let photoUrl: string | null = null;
  let photoSaveFailed = false;
  if (parsedImage && input.savePhoto && isObjectStorageConfigured()) {
    try {
      photoUrl = await uploadMealPhoto({ userId, ...parsedImage });
    } catch {
      photoSaveFailed = true;
    }
  }

  return {
    provider,
    mealType: output.mealType ?? input.mealType ?? null,
    items,
    photoUrl,
    ...(photoSaveFailed ? { photoSaveFailed: true } : {}),
  };
}
