import type { EXERCISE_CATEGORIES } from "@/lib/validators/exercise";

type Category = (typeof EXERCISE_CATEGORIES)[number];

export interface Activity {
  title: string;
  category: Category;
  activityType: string;
}

/** First match wins, so specific names come before general ones. */
const RULES: [RegExp, Category, string?][] = [
  [/strength|weight|resistance|crossfit|calisthenics/, "strength", "strength training"],
  [/core training|cross training/, "strength"],
  [/stair|step/, "cardio"],
  [/yoga|pilates|stretch|flexibility|barre|tai chi|cooldown|mind and body|breathing/, "flexibility"],
  [/table tennis|ping pong|pickleball|tennis|badminton|squash|racquet|padel/, "sports"],
  [/soccer|football|basketball|baseball|softball|volleyball|cricket|rugby|hockey|lacrosse/, "sports"],
  [/golf|boxing|martial|wrestling|fencing|climb|gymnastics|handball|polo/, "sports"],
  [/surf|sail|skat|snowboard|downhill|alpine|curling|bowling|archery|equestrian|frisbee|disc/, "sports"],
  [/run|jog/, "cardio", "running"],
  [/hik/, "cardio", "hiking"],
  [/walk/, "cardio", "walking"],
  [/cycl|bik|ride/, "cardio", "cycling"],
  [/swim/, "cardio", "swimming"],
  [/row|paddl|kayak|canoe/, "cardio", "rowing"],
  [/elliptical|ski|snowshoe|danc|jump rope|interval|hiit|cardio|aerobic|boot camp/, "cardio"],
];

function toWords(name: string): string {
  return name
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

/** Maps a service's activity name, such as "TraditionalStrengthTraining", to Diel's types. */
export function classifyActivity(name: string): Activity {
  const words = toWords(name) || "workout";
  const rule = RULES.find(([pattern]) => pattern.test(words));
  const title = words.charAt(0).toUpperCase() + words.slice(1);
  return {
    title: title.slice(0, 120),
    category: rule?.[1] ?? "other",
    activityType: (rule?.[2] ?? words).slice(0, 60),
  };
}
