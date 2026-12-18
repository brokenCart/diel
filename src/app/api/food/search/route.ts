import { NextResponse } from "next/server";
import { validationErrorResponse } from "@/lib/api-utils";
import { isLikelyBarcode, normalizeBarcode } from "@/lib/health/nutrition";
import { NutritionUpstreamError, searchNutrition } from "@/lib/nutrition-service";
import { requireApiSession } from "@/lib/session";
import { nutritionSearchQuerySchema } from "@/lib/validators/food";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const { errorResponse } = await requireApiSession();
  if (errorResponse) return errorResponse;

  const { searchParams } = new URL(request.url);
  const rawQ = searchParams.get("q")?.trim() || undefined;
  const rawBarcode = searchParams.get("barcode")?.trim() || undefined;
  const rawSource = searchParams.get("source")?.trim() || undefined;

  const promotedBarcode =
    !rawBarcode && rawQ && isLikelyBarcode(rawQ)
      ? normalizeBarcode(rawQ)
      : rawBarcode
        ? normalizeBarcode(rawBarcode)
        : undefined;

  const parsed = nutritionSearchQuerySchema.safeParse({
    q: promotedBarcode ? undefined : rawQ,
    barcode: promotedBarcode,
    source: rawSource,
  });

  if (!parsed.success) {
    return validationErrorResponse(parsed.error);
  }

  try {
    const result = await searchNutrition(parsed.data);
    return NextResponse.json(result);
  } catch (err) {
    if (err instanceof NutritionUpstreamError) {
      return NextResponse.json({ error: err.message }, { status: 502 });
    }
    return NextResponse.json(
      { error: "Failed to search nutrition databases" },
      { status: 500 }
    );
  }
}
