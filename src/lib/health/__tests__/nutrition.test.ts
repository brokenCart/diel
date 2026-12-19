import { describe, expect, it } from "vitest";
import {
  dedupeNutritionItems,
  isLikelyBarcode,
  macroCalories,
  normalizeBarcode,
  normalizeOpenFoodFactsProduct,
  normalizeUsdaFood,
  scaleNutrition,
} from "@/lib/health/nutrition";

describe("nutrition helpers", () => {
  it("recognizes and normalizes valid barcodes", () => {
    expect(isLikelyBarcode("049000028904")).toBe(true);
    expect(isLikelyBarcode("0490-0002-8904")).toBe(true);
    expect(isLikelyBarcode("12345")).toBe(false);
    expect(isLikelyBarcode("chicken 100g")).toBe(false);
    expect(normalizeBarcode(" 0490-0002 8904 ")).toBe("049000028904");
  });

  it("scales calories and macros cleanly by serving multiplier", () => {
    const scaled = scaleNutrition(
      { calories: 250, proteinG: 20.5, carbsG: 30.2, fatG: 8.4, fiberG: 4.1 },
      1.5
    );
    expect(scaled).toEqual({
      calories: 375,
      proteinG: 30.8,
      carbsG: 45.3,
      fatG: 12.6,
      fiberG: 6.2,
    });

    // Invalid multipliers fall back to 1x.
    expect(
      scaleNutrition(
        { calories: 200, proteinG: 10, carbsG: 20, fatG: 5, fiberG: 2 },
        0
      )
    ).toEqual({ calories: 200, proteinG: 10, carbsG: 20, fatG: 5, fiberG: 2 });
  });

  it("normalizes Open Food Facts per-serving and per-100g products including kJ fallback", () => {
    const perServing = normalizeOpenFoodFactsProduct({
      code: "0012345678905",
      product_name: "Greek Yogurt",
      brands: "Chobani, Other",
      serving_size: "170 g",
      serving_quantity: 170,
      nutriments: {
        "energy-kcal_serving": 100,
        proteins_serving: 17,
        carbohydrates_serving: 6,
        fat_serving: 0,
        fiber_serving: 0,
      },
    });
    expect(perServing).toMatchObject({
      source: "openfoodfacts",
      name: "Greek Yogurt",
      brand: "Chobani",
      barcode: "0012345678905",
      servingSize: 170,
      servingUnit: "g",
      calories: 100,
      proteinG: 17,
    });

    const per100gKj = normalizeOpenFoodFactsProduct({
      code: "3017620422003",
      product_name: "Oat Drink",
      nutriments: {
        "energy-kj_100g": 418.4,
        proteins_100g: 1.1,
        carbohydrates_100g: 6.5,
        fat_100g: 1.5,
      },
    });
    expect(per100gKj).toMatchObject({
      servingSize: 100,
      servingUnit: "g",
      calories: 100,
      proteinG: 1.1,
      carbsG: 6.5,
      fatG: 1.5,
    });

    const searchALicious = normalizeOpenFoodFactsProduct({
      code: "9310653103609",
      product_name: "Greek Yogurt",
      brands: ["xx:Chobani"],
      serving_quantity: 160,
      serving_size: "1 serving (160 g)",
      nutriments: {
        "energy-kcal_100g": 86,
        proteins_100g: 8.6,
        carbohydrates_100g: 3.9,
        fat_100g: 4,
      },
    });
    expect(searchALicious).toMatchObject({
      source: "openfoodfacts",
      name: "Greek Yogurt",
      brand: "Chobani",
      barcode: "9310653103609",
      servingSize: 160,
      servingUnit: "g",
      servingLabel: "1 serving (160 g)",
      calories: 138,
      proteinG: 13.8,
      carbsG: 6.2,
      fatG: 6.4,
    });

    const offEdgeCases = normalizeOpenFoodFactsProduct({
      code: "3017620422003",
      product_name_en: "Soy Shake",
      brands: "en:Alpro, Other",
      serving_quantity: 2500,
      serving_size: "1 bottle (250 ml)",
      serving_quantity_unit: "ml",
      nutriments: {
        "energy-kj_serving": 627.6,
        "energy-kcal_100g": 60,
        proteins_100g: -2,
        carbohydrates_100g: 5,
        fat_100g: 2,
      },
    });
    expect(offEdgeCases).toMatchObject({
      name: "Soy Shake",
      brand: "Alpro",
      servingSize: 2500,
      servingUnit: "ml",
      calories: 150,
      proteinG: 0,
    });

    const offEmptyBrands = normalizeOpenFoodFactsProduct({
      code: "99999999",
      product_name: "Bulk Water",
      brands: ["   "],
      serving_quantity: 5000,
      nutriments: { "energy-kcal_100g": 0 },
    });
    expect(offEmptyBrands).toMatchObject({
      brand: null,
      servingSize: 100,
      servingUnit: "g",
    });

    expect(normalizeOpenFoodFactsProduct({ code: "123456" })).toBeNull();
  });

  it("normalizes USDA FoodData Central foods with branded serving scaling and skips kJ", () => {
    const branded = normalizeUsdaFood({
      fdcId: 123456,
      description: "Protein Bar",
      brandName: "Quest",
      gtinUpc: "888849000018",
      servingSize: 60,
      servingSizeUnit: "g",
      householdServingFullText: "1 bar",
      foodNutrients: [
        { nutrientNumber: "268", unitName: "kJ", value: 1400 },
        { nutrientNumber: "208", unitName: "KCAL", value: 333.3 },
        { nutrientNumber: "203", unitName: "G", value: 35 },
        { nutrientNumber: "205", unitName: "G", value: 36.7 },
        { nutrientNumber: "204", unitName: "G", value: 11.7 },
        { nutrientNumber: "291", unitName: "G", value: 20 },
      ],
    });
    expect(branded).toMatchObject({
      source: "usda",
      fdcId: "123456",
      barcode: "888849000018",
      servingSize: 60,
      servingUnit: "g",
      servingLabel: "1 bar (60 g)",
      calories: 200,
      proteinG: 21,
      carbsG: 22,
      fatG: 7,
      fiberG: 12,
    });

    const mlDrink = normalizeUsdaFood({
      fdcId: 222,
      description: "Oat Beverage",
      servingSize: 250,
      servingSizeUnit: "MLT",
      foodNutrients: [
        { nutrientNumber: "957", unitName: "kJ", amount: 209.2 },
        { nutrientNumber: "203", amount: 1.2 },
      ],
    });
    expect(mlDrink).toMatchObject({
      servingSize: 250,
      servingUnit: "ml",
      calories: 125,
      proteinG: 3,
    });

    const ozFallback = normalizeUsdaFood({
      fdcId: 333,
      description: "Mixed Nuts",
      servingSize: 1,
      servingSizeUnit: "oz",
      foodNutrients: [{ nutrientId: 1008, value: 607 }],
    });
    expect(ozFallback).toMatchObject({
      servingSize: 100,
      servingUnit: "g",
      calories: 607,
    });

    const unscaled = normalizeUsdaFood({
      fdcId: 999,
      description: "Banana, raw",
      foodNutrients: [
        { nutrientId: 1008, value: 89 },
        { nutrientId: 1003, value: 1.09 },
        { nutrientId: 1005, value: 22.84 },
        { nutrientId: 1004, value: 0.33 },
      ],
    });
    expect(unscaled).toMatchObject({
      servingSize: 100,
      servingUnit: "g",
      calories: 89,
      proteinG: 1.1,
      carbsG: 22.8,
      fatG: 0.3,
    });
  });

  it("deduplicates items by leading-zero barcode and name keeping richer macro entries", () => {
    const emptyEntry = normalizeOpenFoodFactsProduct({
      code: "0012345678905",
      product_name: "Almond Milk",
      brands: "Silk",
      nutriments: {},
    })!;
    const richEntry = normalizeUsdaFood({
      fdcId: 555,
      description: "Almond Milk Unsweetened",
      brandName: "Silk",
      gtinUpc: "12345678905",
      foodNutrients: [
        { nutrientId: 1008, value: 30 },
        { nutrientId: 1003, value: 1 },
        { nutrientId: 1004, value: 2.5 },
      ],
    })!;

    const deduped = dedupeNutritionItems([emptyEntry, richEntry]);
    expect(deduped).toHaveLength(1);
    expect(deduped[0].source).toBe("usda");
    expect(deduped[0].calories).toBe(30);
  });

  it("adds up the calories in a set of macros", () => {
    expect(macroCalories(150, 200, 65)).toEqual({
      protein: 600,
      carbs: 800,
      fat: 585,
      total: 1985,
    });
    expect(macroCalories(0, 0, 0).total).toBe(0);
  });
});
