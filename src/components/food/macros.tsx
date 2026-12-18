import type { DashboardResponseDto } from "@/lib/types";
import { formatNumber } from "@/lib/health/units";
import { Avocado, FishSimple, Grains } from "@/components/ui/icons";
import { ratioOf, Rings } from "@/components/ui/rings";

type FoodSummary = DashboardResponseDto["summary"]["food"];

export function macroStats(food: FoodSummary) {
  return [
    {
      id: "protein",
      label: "Protein",
      eaten: food.proteinG,
      goal: food.proteinGoalG,
      ring: "text-rose-500",
      text: "text-protein",
      icon: FishSimple,
    },
    {
      id: "carbs",
      label: "Carbs",
      eaten: food.carbsG,
      goal: food.carbsGoalG,
      ring: "text-amber-500",
      text: "text-carbs",
      icon: Grains,
    },
    {
      id: "fat",
      label: "Fat",
      eaten: food.fatG,
      goal: food.fatGoalG,
      ring: "text-teal-500",
      text: "text-fat",
      icon: Avocado,
    },
  ].map((macro) => {
    const left = Math.round(macro.goal - macro.eaten);
    return {
      ...macro,
      amount: `${formatNumber(Math.abs(left))}g`,
      caption: `${macro.label} ${left < 0 ? "over" : "left"}`,
      ratio: ratioOf(macro.eaten, macro.goal),
    };
  });
}

export function MacroRing({
  macro,
  className,
}: {
  macro: ReturnType<typeof macroStats>[number];
  className?: string;
}) {
  const Glyph = macro.icon;
  return (
    <Rings
      size={48}
      stroke={5}
      animate
      className={className}
      rings={[{ id: macro.id, ratio: macro.ratio, className: macro.ring }]}
    >
      <Glyph weight="fill" className={`w-[45%] h-auto ${macro.text}`} aria-hidden="true" />
    </Rings>
  );
}
