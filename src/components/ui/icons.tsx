"use client";

import type { Icon } from "@phosphor-icons/react";
import { ArrowCounterClockwise } from "@phosphor-icons/react/dist/csr/ArrowCounterClockwise";
import { ArrowsClockwise } from "@phosphor-icons/react/dist/csr/ArrowsClockwise";
import { Avocado } from "@phosphor-icons/react/dist/csr/Avocado";
import { Barbell } from "@phosphor-icons/react/dist/csr/Barbell";
import { Barcode } from "@phosphor-icons/react/dist/csr/Barcode";
import { BookOpen } from "@phosphor-icons/react/dist/csr/BookOpen";
import { BowlFood } from "@phosphor-icons/react/dist/csr/BowlFood";
import { CalendarBlank } from "@phosphor-icons/react/dist/csr/CalendarBlank";
import { Camera } from "@phosphor-icons/react/dist/csr/Camera";
import { CaretDown } from "@phosphor-icons/react/dist/csr/CaretDown";
import { CaretLeft } from "@phosphor-icons/react/dist/csr/CaretLeft";
import { CaretRight } from "@phosphor-icons/react/dist/csr/CaretRight";
import { CaretUpDown } from "@phosphor-icons/react/dist/csr/CaretUpDown";
import { ChartLineUp } from "@phosphor-icons/react/dist/csr/ChartLineUp";
import { Check } from "@phosphor-icons/react/dist/csr/Check";
import { CheckCircle } from "@phosphor-icons/react/dist/csr/CheckCircle";
import { CloudSlash } from "@phosphor-icons/react/dist/csr/CloudSlash";
import { Coffee } from "@phosphor-icons/react/dist/csr/Coffee";
import { Cookie } from "@phosphor-icons/react/dist/csr/Cookie";
import { Drop } from "@phosphor-icons/react/dist/csr/Drop";
import { Eye } from "@phosphor-icons/react/dist/csr/Eye";
import { EyeSlash } from "@phosphor-icons/react/dist/csr/EyeSlash";
import { Fire } from "@phosphor-icons/react/dist/csr/Fire";
import { ForkKnife } from "@phosphor-icons/react/dist/csr/ForkKnife";
import { Heartbeat } from "@phosphor-icons/react/dist/csr/Heartbeat";
import { FishSimple } from "@phosphor-icons/react/dist/csr/FishSimple";
import { Grains } from "@phosphor-icons/react/dist/csr/Grains";
import { House } from "@phosphor-icons/react/dist/csr/House";
import { Info } from "@phosphor-icons/react/dist/csr/Info";
import { Lightning } from "@phosphor-icons/react/dist/csr/Lightning";
import { ListChecks } from "@phosphor-icons/react/dist/csr/ListChecks";
import { MagnifyingGlass } from "@phosphor-icons/react/dist/csr/MagnifyingGlass";
import { Minus } from "@phosphor-icons/react/dist/csr/Minus";
import { Moon } from "@phosphor-icons/react/dist/csr/Moon";
import { Orange } from "@phosphor-icons/react/dist/csr/Orange";
import { Pause } from "@phosphor-icons/react/dist/csr/Pause";
import { PencilSimple } from "@phosphor-icons/react/dist/csr/PencilSimple";
import { PersonSimpleRun } from "@phosphor-icons/react/dist/csr/PersonSimpleRun";
import { PersonSimpleTaiChi } from "@phosphor-icons/react/dist/csr/PersonSimpleTaiChi";
import { PintGlass } from "@phosphor-icons/react/dist/csr/PintGlass";
import { Play } from "@phosphor-icons/react/dist/csr/Play";
import { PlayCircle } from "@phosphor-icons/react/dist/csr/PlayCircle";
import { Plus } from "@phosphor-icons/react/dist/csr/Plus";
import { Repeat } from "@phosphor-icons/react/dist/csr/Repeat";
import { SoccerBall } from "@phosphor-icons/react/dist/csr/SoccerBall";
import { SpeakerHigh } from "@phosphor-icons/react/dist/csr/SpeakerHigh";
import { SpeakerSlash } from "@phosphor-icons/react/dist/csr/SpeakerSlash";
import { Sparkle } from "@phosphor-icons/react/dist/csr/Sparkle";
import { Star } from "@phosphor-icons/react/dist/csr/Star";
import { Sun } from "@phosphor-icons/react/dist/csr/Sun";
import { SunHorizon } from "@phosphor-icons/react/dist/csr/SunHorizon";
import { TeaBag } from "@phosphor-icons/react/dist/csr/TeaBag";
import { Timer } from "@phosphor-icons/react/dist/csr/Timer";
import { Trophy } from "@phosphor-icons/react/dist/csr/Trophy";
import { WarningCircle } from "@phosphor-icons/react/dist/csr/WarningCircle";
import { X } from "@phosphor-icons/react/dist/csr/X";
import { cn } from "@/lib/utils";

export {
  ArrowCounterClockwise,
  ArrowsClockwise,
  Avocado,
  Barbell,
  Barcode,
  BookOpen,
  CalendarBlank,
  Camera,
  CaretDown,
  CaretLeft,
  CaretRight,
  CaretUpDown,
  ChartLineUp,
  Check,
  CheckCircle,
  CloudSlash,
  Eye,
  EyeSlash,
  Fire,
  FishSimple,
  Grains,
  House,
  Info,
  ListChecks,
  MagnifyingGlass,
  Minus,
  Pause,
  PencilSimple,
  PersonSimpleRun,
  Play,
  PlayCircle,
  Plus,
  Repeat,
  SpeakerHigh,
  SpeakerSlash,
  Sparkle,
  Star,
  Timer,
  Trophy,
  WarningCircle,
  X,
};
export type { Icon };

export type Domain = "water" | "food" | "exercise" | "sleep";

export const DOMAINS: Record<
  Domain,
  {
    label: string;
    href: string;
    icon: Icon;
    /** Text color, tuned for contrast on a surface. */
    text: string;
    /** Saturated field. */
    solid: string;
    /** Quiet field behind a colored icon. */
    tint: string;
  }
> = {
  water: {
    label: "Water",
    href: "/water",
    icon: Drop,
    text: "text-water",
    solid: "bg-sky-500",
    tint: "bg-sky-500/15 dark:bg-sky-400/20",
  },
  food: {
    label: "Food",
    href: "/food",
    icon: ForkKnife,
    text: "text-food",
    solid: "bg-emerald-500",
    tint: "bg-emerald-500/15 dark:bg-emerald-400/20",
  },
  exercise: {
    label: "Exercise",
    href: "/exercise",
    icon: PersonSimpleRun,
    text: "text-exercise",
    solid: "bg-orange-500",
    tint: "bg-orange-500/15 dark:bg-orange-400/20",
  },
  sleep: {
    label: "Sleep",
    href: "/sleep",
    icon: Moon,
    text: "text-sleep",
    solid: "bg-indigo-500",
    tint: "bg-indigo-500/15 dark:bg-indigo-400/25",
  },
};

export const DOMAIN_ORDER: Domain[] = ["water", "food", "exercise", "sleep"];

export const BEVERAGE_ICONS: Record<string, Icon> = {
  water: Drop,
  electrolytes: Lightning,
  milk: PintGlass,
  tea: TeaBag,
  juice: Orange,
  coffee: Coffee,
  other: PintGlass,
};

export const MEAL_ICONS: Record<string, Icon> = {
  breakfast: SunHorizon,
  lunch: Sun,
  dinner: BowlFood,
  snack: Cookie,
};

export const CATEGORY_ICONS: Record<string, Icon> = {
  cardio: PersonSimpleRun,
  strength: Barbell,
  flexibility: PersonSimpleTaiChi,
  sports: SoccerBall,
  other: Heartbeat,
};

const tileSizes = {
  sm: "size-7 rounded-lg [&_svg]:size-4",
  md: "size-10 rounded-xl [&_svg]:size-[1.35rem]",
  lg: "size-12 rounded-2xl [&_svg]:size-6",
} as const;

export function IconTile({
  domain,
  icon,
  size = "md",
  solid = false,
  className,
}: {
  domain: Domain;
  icon?: Icon;
  size?: keyof typeof tileSizes;
  solid?: boolean;
  className?: string;
}) {
  const meta = DOMAINS[domain];
  const Glyph = icon ?? meta.icon;
  return (
    <span
      aria-hidden="true"
      className={cn(
        "flex shrink-0 items-center justify-center",
        tileSizes[size],
        solid ? cn(meta.solid, "text-white") : cn(meta.tint, meta.text),
        className
      )}
    >
      <Glyph weight="fill" />
    </span>
  );
}
