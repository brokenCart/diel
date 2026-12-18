import { eq, gt, and } from "drizzle-orm";
import { db, isDatabaseConfigured } from "@/db";
import { nutritionCache } from "@/db/schema";
import {
  dedupeNutritionItems,
  normalizeBarcode,
  normalizeOpenFoodFactsProduct,
  normalizeUsdaFood,
  type NutritionItemDto,
  type NutritionSearchSource,
} from "@/lib/health/nutrition";
import type { NutritionSearchResponseDto } from "@/lib/types";

const MAX_MEM_ENTRIES = 200;
const SEARCH_TTL_MS = 24 * 60 * 60 * 1000;
const BARCODE_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const EMPTY_BARCODE_TTL_MS = 5 * 60 * 1000;
const REQUEST_TIMEOUT_MS = 10000;
const OFF_USER_AGENT = "Diel/0.2 (https://github.com/diel)";

interface MemoryCacheEntry {
  items: NutritionItemDto[];
  expiresAtMs: number;
}

const memoryCache = new Map<string, MemoryCacheEntry>();

export class NutritionUpstreamError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "NutritionUpstreamError";
  }
}

function readMemoryCache(key: string): NutritionItemDto[] | null {
  const entry = memoryCache.get(key);
  if (!entry) return null;
  if (entry.expiresAtMs <= Date.now()) {
    memoryCache.delete(key);
    return null;
  }
  memoryCache.delete(key);
  memoryCache.set(key, entry);
  return entry.items;
}

function writeMemoryCache(key: string, items: NutritionItemDto[], ttlMs: number): void {
  if (memoryCache.size >= MAX_MEM_ENTRIES) {
    const oldestKey = memoryCache.keys().next().value;
    if (oldestKey) memoryCache.delete(oldestKey);
  }
  memoryCache.set(key, {
    items,
    expiresAtMs: Date.now() + ttlMs,
  });
}

async function readDbCache(key: string): Promise<NutritionItemDto[] | null> {
  if (!isDatabaseConfigured()) return null;
  try {
    const now = new Date();
    const [row] = await db
      .select({
        payload: nutritionCache.payload,
        expiresAt: nutritionCache.expiresAt,
      })
      .from(nutritionCache)
      .where(
        and(eq(nutritionCache.cacheKey, key), gt(nutritionCache.expiresAt, now))
      )
      .limit(1);

    if (!row) return null;
    const ttlMs = Math.max(1000, row.expiresAt.getTime() - Date.now());
    writeMemoryCache(key, row.payload, ttlMs);
    return row.payload;
  } catch {
    return null;
  }
}

async function writeDbCache(
  key: string,
  provider: NutritionSearchSource,
  queryType: "search" | "barcode",
  items: NutritionItemDto[],
  ttlMs: number
): Promise<void> {
  if (!isDatabaseConfigured()) return;
  try {
    const now = new Date();
    const expiresAt = new Date(now.getTime() + ttlMs);
    await db
      .insert(nutritionCache)
      .values({
        cacheKey: key,
        provider,
        queryType,
        payload: items,
        expiresAt,
        createdAt: now,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: nutritionCache.cacheKey,
        set: {
          provider,
          queryType,
          payload: items,
          expiresAt,
          updatedAt: now,
        },
      });
  } catch {
    // DB cache failure must never fail a live nutrition lookup.
  }
}

async function fetchOpenFoodFacts(params: {
  q?: string;
  barcode?: string;
}): Promise<NutritionItemDto[]> {
  if (params.barcode) {
    const fields =
      "code,product_name,product_name_en,brands,serving_size,serving_quantity,serving_quantity_unit,nutriments";
    const url = `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(
      params.barcode
    )}.json?fields=${fields}`;
    const res = await fetch(url, {
      headers: {
        "User-Agent": OFF_USER_AGENT,
        Accept: "application/json",
      },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    if (res.status === 404) return [];
    if (!res.ok) {
      throw new Error(`Open Food Facts returned HTTP ${res.status}`);
    }
    const json = (await res.json()) as { status?: number; product?: unknown };
    if (json.status !== 1 || !json.product) return [];
    const normalized = normalizeOpenFoodFactsProduct(json.product);
    return normalized ? [normalized] : [];
  }

  const query = params.q ?? "";
  const searchFields = "code,product_name,brands,serving_size,serving_quantity,nutriments";
  const url = `https://search.openfoodfacts.org/search?q=${encodeURIComponent(
    query
  )}&page_size=12&fields=${searchFields}`;
  const res = await fetch(url, {
    headers: {
      "User-Agent": OFF_USER_AGENT,
      Accept: "application/json",
    },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  if (!res.ok) {
    throw new Error(`Open Food Facts returned HTTP ${res.status}`);
  }
  const json = (await res.json()) as { hits?: unknown[]; products?: unknown[] };
  const rawList = Array.isArray(json.hits)
    ? json.hits
    : Array.isArray(json.products)
      ? json.products
      : [];

  const items = rawList
    .map(normalizeOpenFoodFactsProduct)
    .filter((item): item is NutritionItemDto => item !== null);

  // Keep products with nutrition facts ahead of zero-macro entries.
  const withMacros: NutritionItemDto[] = [];
  const withoutMacros: NutritionItemDto[] = [];
  for (const item of items) {
    if (
      item.calories > 0 ||
      item.proteinG > 0 ||
      item.carbsG > 0 ||
      item.fatG > 0
    ) {
      withMacros.push(item);
    } else {
      withoutMacros.push(item);
    }
  }
  return [...withMacros, ...withoutMacros];
}

function stripLeadingZeros(code: string): string {
  return code.replace(/^0+/, "") || code;
}

async function fetchUsdaFoods(params: {
  q?: string;
  barcode?: string;
}): Promise<NutritionItemDto[]> {
  const apiKey = process.env.USDA_API_KEY?.trim() || "DEMO_KEY";
  const isBarcode = Boolean(params.barcode);
  const term = params.barcode ?? params.q ?? "";

  const searchParams = new URLSearchParams({
    api_key: apiKey,
    query: term,
    pageSize: isBarcode ? "8" : "12",
  });
  if (isBarcode) {
    searchParams.set("dataType", "Branded");
  }

  const url = `https://api.nal.usda.gov/fdc/v1/foods/search?${searchParams.toString()}`;
  const res = await fetch(url, {
    headers: { Accept: "application/json" },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  if (!res.ok) {
    throw new Error(`USDA FoodData Central returned HTTP ${res.status}`);
  }
  const json = (await res.json()) as { foods?: unknown[] };
  if (!Array.isArray(json.foods)) return [];

  const normalized = json.foods
    .map(normalizeUsdaFood)
    .filter((item): item is NutritionItemDto => item !== null);

  if (isBarcode && params.barcode) {
    const target = stripLeadingZeros(normalizeBarcode(params.barcode));
    const exactMatches = normalized.filter(
      (item) => item.barcode && stripLeadingZeros(item.barcode) === target
    );
    return exactMatches;
  }

  return normalized;
}

export async function searchNutrition(params: {
  q?: string;
  barcode?: string;
  source?: NutritionSearchSource;
}): Promise<NutritionSearchResponseDto> {
  const source: NutritionSearchSource = params.source ?? "all";
  const barcode = params.barcode ? normalizeBarcode(params.barcode) : null;
  const query = !barcode && params.q ? params.q.trim().replace(/\s+/g, " ") : null;

  const queryType = barcode ? "barcode" : "search";
  const normalizedTerm = barcode ?? (query ? query.toLowerCase() : "");
  const cacheKey = `${source}:${queryType}:${normalizedTerm}`;

  const memHit = readMemoryCache(cacheKey);
  if (memHit) {
    return {
      query,
      barcode,
      source,
      cached: true,
      items: memHit,
    };
  }

  const dbHit = await readDbCache(cacheKey);
  if (dbHit) {
    return {
      query,
      barcode,
      source,
      cached: true,
      items: dbHit,
    };
  }

  const providers: ("openfoodfacts" | "usda")[] =
    source === "all" ? ["openfoodfacts", "usda"] : [source];

  const settled = await Promise.allSettled(
    providers.map((provider) =>
      provider === "openfoodfacts"
        ? fetchOpenFoodFacts({ q: query ?? undefined, barcode: barcode ?? undefined })
        : fetchUsdaFoods({ q: query ?? undefined, barcode: barcode ?? undefined })
    )
  );

  const collected: NutritionItemDto[] = [];
  let succeededCount = 0;

  for (const outcome of settled) {
    if (outcome.status === "fulfilled") {
      succeededCount += 1;
      collected.push(...outcome.value);
    }
  }

  if (succeededCount === 0) {
    throw new NutritionUpstreamError("Could not reach nutrition databases");
  }

  const items = dedupeNutritionItems(collected).slice(0, 24);
  const partialError =
    succeededCount < providers.length
      ? "One nutrition database did not respond"
      : undefined;

  if (!partialError && (items.length > 0 || queryType === "barcode")) {
    const ttlMs =
      queryType === "barcode"
        ? items.length > 0
          ? BARCODE_TTL_MS
          : EMPTY_BARCODE_TTL_MS
        : SEARCH_TTL_MS;
    writeMemoryCache(cacheKey, items, ttlMs);
    await writeDbCache(cacheKey, source, queryType, items, ttlMs);
  }

  return {
    query,
    barcode,
    source,
    cached: false,
    ...(partialError ? { partialError } : {}),
    items,
  };
}
