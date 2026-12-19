export type NutritionSource = "openfoodfacts" | "usda";
export type NutritionSearchSource = "all" | NutritionSource;

export interface NutritionItemDto {
  id: string;
  source: NutritionSource;
  name: string;
  brand: string | null;
  barcode: string | null;
  fdcId: string | null;
  servingSize: number;
  servingUnit: string;
  servingLabel: string | null;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG: number;
}

function roundMacro(value: number): number {
  const safe = Math.max(0, value);
  return Math.round(safe * 10 + 1e-9) / 10;
}

function toFiniteNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return null;
}

function cleanText(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim().replace(/\s+/g, " ");
  return trimmed.length > 0 ? trimmed : null;
}

export function normalizeBarcode(input: string): string {
  return input.trim().replace(/\D/g, "");
}

export function isLikelyBarcode(input: string): boolean {
  const cleaned = input.trim().replace(/[\s-]+/g, "");
  return /^\d{6,14}$/.test(cleaned);
}

export function scaleNutrition(
  base: {
    calories: number;
    proteinG: number;
    carbsG: number;
    fatG: number;
    fiberG: number;
  },
  servings: number
): {
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG: number;
} {
  const factor = Number.isFinite(servings) && servings > 0 ? servings : 1;
  return {
    calories: Math.max(0, Math.round(Math.max(0, base.calories) * factor)),
    proteinG: roundMacro(base.proteinG * factor),
    carbsG: roundMacro(base.carbsG * factor),
    fatG: roundMacro(base.fatG * factor),
    fiberG: roundMacro(base.fiberG * factor),
  };
}

function inferServingUnit(rawUnit: unknown, servingText: string | null): string {
  const direct = cleanText(rawUnit)?.toLowerCase();
  if (direct === "ml" || direct === "mlt") return "ml";
  if (direct === "g" || direct === "grm") return "g";
  if (servingText) {
    if (/\bml\b/i.test(servingText)) return "ml";
    if (/\bg\b/i.test(servingText)) return "g";
  }
  return "g";
}

function extractOffBrand(rawBrands: unknown): string | null {
  let candidate: string | null = null;
  if (Array.isArray(rawBrands)) {
    for (const entry of rawBrands) {
      const cleaned = cleanText(entry);
      if (cleaned) {
        candidate = cleaned;
        break;
      }
    }
  } else {
    const brandRaw = cleanText(rawBrands);
    if (brandRaw) {
      candidate = brandRaw.split(",")[0]?.trim() || null;
    }
  }
  if (!candidate) return null;
  const stripped = candidate.replace(/^[a-z]{2}:/i, "").trim();
  return stripped || null;
}

export function normalizeOpenFoodFactsProduct(raw: unknown): NutritionItemDto | null {
  if (!raw || typeof raw !== "object") return null;
  const record = raw as Record<string, unknown>;
  const name = cleanText(record.product_name) ?? cleanText(record.product_name_en);
  if (!name) return null;

  const rawCode = cleanText(record.code) ?? cleanText(record.id);
  const barcode = rawCode && isLikelyBarcode(rawCode) ? normalizeBarcode(rawCode) : null;
  const brand = extractOffBrand(record.brands);
  const servingText = cleanText(record.serving_size);
  const servingQty = toFiniteNumber(record.serving_quantity);

  const nutriments =
    record.nutriments && typeof record.nutriments === "object"
      ? (record.nutriments as Record<string, unknown>)
      : {};

  const kcalServing = toFiniteNumber(nutriments["energy-kcal_serving"]);
  const kjServing = toFiniteNumber(nutriments["energy-kj_serving"]);
  const hasServingEnergy = kcalServing !== null || kjServing !== null;

  const kcal100 = toFiniteNumber(nutriments["energy-kcal_100g"]);
  const kj100 = toFiniteNumber(nutriments["energy-kj_100g"]);
  const has100gEnergy = kcal100 !== null || kj100 !== null;

  const useDirectServing = Boolean(servingQty && servingQty > 0 && hasServingEnergy);
  const useScaled100g =
    !useDirectServing &&
    Boolean(servingQty && servingQty > 0 && servingQty <= 2000 && has100gEnergy);

  const suffix = useDirectServing ? "serving" : "100g";
  const scale = useScaled100g && servingQty ? servingQty / 100 : 1;

  const kcalRaw = toFiniteNumber(nutriments[`energy-kcal_${suffix}`]);
  const kjRaw = toFiniteNumber(nutriments[`energy-kj_${suffix}`]);
  const calories =
    kcalRaw !== null
      ? Math.max(0, Math.round(kcalRaw * scale))
      : kjRaw !== null
        ? Math.max(0, Math.round((kjRaw / 4.184) * scale))
        : 0;

  const proteinG = roundMacro((toFiniteNumber(nutriments[`proteins_${suffix}`]) ?? 0) * scale);
  const carbsG = roundMacro((toFiniteNumber(nutriments[`carbohydrates_${suffix}`]) ?? 0) * scale);
  const fatG = roundMacro((toFiniteNumber(nutriments[`fat_${suffix}`]) ?? 0) * scale);
  const fiberG = roundMacro((toFiniteNumber(nutriments[`fiber_${suffix}`]) ?? 0) * scale);

  const servingUnit = inferServingUnit(record.serving_quantity_unit, servingText);
  const hasServingSize = (useDirectServing || useScaled100g) && servingQty;
  const servingSize = hasServingSize ? Math.round(servingQty * 100) / 100 : 100;
  const servingLabel = hasServingSize
    ? servingText ?? `${servingSize} ${servingUnit}`
    : `100 ${servingUnit}`;

  const idKey = barcode ?? `${name.toLowerCase().slice(0, 40)}-${calories}`;
  return {
    id: `off:${idKey}`,
    source: "openfoodfacts",
    name,
    brand,
    barcode,
    fdcId: null,
    servingSize,
    servingUnit,
    servingLabel,
    calories,
    proteinG,
    carbsG,
    fatG,
    fiberG,
  };
}

interface UsdaNutrientRow {
  nutrientId?: number;
  nutrientNumber?: string | number;
  unitName?: string;
  value?: number;
  amount?: number;
}

function readUsdaNutrient(
  nutrients: UsdaNutrientRow[],
  numbers: string[],
  ids: number[]
): { value: number; unitName?: string } | null {
  for (const row of nutrients) {
    const num = row.nutrientNumber !== undefined ? String(row.nutrientNumber) : "";
    const id = row.nutrientId;
    if ((num && numbers.includes(num)) || (id !== undefined && ids.includes(id))) {
      const val = toFiniteNumber(row.value ?? row.amount);
      if (val !== null) {
        return { value: val, unitName: row.unitName };
      }
    }
  }
  return null;
}

export function normalizeUsdaFood(raw: unknown): NutritionItemDto | null {
  if (!raw || typeof raw !== "object") return null;
  const record = raw as Record<string, unknown>;
  const name = cleanText(record.description);
  if (!name) return null;

  const fdcIdVal = record.fdcId !== undefined && record.fdcId !== null ? String(record.fdcId) : null;
  if (!fdcIdVal) return null;

  const brand = cleanText(record.brandName) ?? cleanText(record.brandOwner);
  const rawBarcode = cleanText(record.gtinUpc);
  const barcode =
    rawBarcode && isLikelyBarcode(rawBarcode) ? normalizeBarcode(rawBarcode) : null;

  const nutrients = Array.isArray(record.foodNutrients)
    ? (record.foodNutrients as UsdaNutrientRow[])
    : [];

  const energyMatch =
    readUsdaNutrient(nutrients, ["208"], [1008]) ??
    readUsdaNutrient(nutrients, ["957", "958"], [2047, 2048]);
  let baseCalories = energyMatch ? energyMatch.value : 0;
  if (energyMatch?.unitName?.toLowerCase() === "kj") {
    baseCalories = baseCalories / 4.184;
  }

  const baseProtein = readUsdaNutrient(nutrients, ["203"], [1003])?.value ?? 0;
  const baseCarbs = readUsdaNutrient(nutrients, ["205"], [1005])?.value ?? 0;
  const baseFat = readUsdaNutrient(nutrients, ["204"], [1004])?.value ?? 0;
  const baseFiber = readUsdaNutrient(nutrients, ["291"], [1079])?.value ?? 0;

  const rawServingSize = toFiniteNumber(record.servingSize);
  const rawUnit = cleanText(record.servingSizeUnit)?.toLowerCase() ?? "";
  const householdText = cleanText(record.householdServingFullText);

  let servingSize = 100;
  let servingUnit = "g";
  let scale = 1;

  if (rawServingSize && rawServingSize > 0) {
    if (rawUnit === "g" || rawUnit === "grm" || rawUnit === "grams" || rawUnit === "gram") {
      servingSize = Math.round(rawServingSize * 100) / 100;
      servingUnit = "g";
      scale = rawServingSize / 100;
    } else if (rawUnit === "ml" || rawUnit === "mlt") {
      servingSize = Math.round(rawServingSize * 100) / 100;
      servingUnit = "ml";
      scale = rawServingSize / 100;
    }
  }

  const servingLabel =
    scale !== 1
      ? householdText
        ? `${householdText} (${servingSize} ${servingUnit})`
        : `${servingSize} ${servingUnit}`
      : `100 ${servingUnit}`;

  return {
    id: `usda:${fdcIdVal}`,
    source: "usda",
    name,
    brand,
    barcode,
    fdcId: fdcIdVal,
    servingSize,
    servingUnit,
    servingLabel,
    calories: Math.max(0, Math.round(Math.max(0, baseCalories) * scale)),
    proteinG: roundMacro(baseProtein * scale),
    carbsG: roundMacro(baseCarbs * scale),
    fatG: roundMacro(baseFat * scale),
    fiberG: roundMacro(baseFiber * scale),
  };
}

function nutritionRichnessScore(item: NutritionItemDto): number {
  let score = 0;
  if (item.calories > 0) score += 2;
  if (item.proteinG > 0) score += 1;
  if (item.carbsG > 0) score += 1;
  if (item.fatG > 0) score += 1;
  if (item.fiberG > 0) score += 0.5;
  if (item.brand) score += 0.25;
  return score;
}

export function dedupeNutritionItems(items: NutritionItemDto[]): NutritionItemDto[] {
  const result: NutritionItemDto[] = [];
  const barcodeIdx = new Map<string, number>();
  const nameIdx = new Map<string, number>();

  for (const item of items) {
    const normBarcode = item.barcode ? item.barcode.replace(/^0+/, "") || item.barcode : null;
    const normName = `${item.name.toLowerCase().trim()}|${(item.brand ?? "").toLowerCase().trim()}`;

    const existingIdx =
      (normBarcode ? barcodeIdx.get(normBarcode) : undefined) ?? nameIdx.get(normName);

    if (existingIdx !== undefined) {
      if (nutritionRichnessScore(item) > nutritionRichnessScore(result[existingIdx])) {
        result[existingIdx] = item;
      }
      continue;
    }

    const idx = result.length;
    result.push(item);
    if (normBarcode) barcodeIdx.set(normBarcode, idx);
    nameIdx.set(normName, idx);
  }

  return result;
}

/** Energy in a set of macros, at 4 kcal per gram of protein and carbs and 9 of fat. */
export function macroCalories(proteinG: number, carbsG: number, fatG: number) {
  const protein = Math.round(proteinG * 4);
  const carbs = Math.round(carbsG * 4);
  const fat = Math.round(fatG * 9);
  return { protein, carbs, fat, total: protein + carbs + fat };
}
