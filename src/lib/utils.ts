import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

// Register the custom type roles from globals.css. Without this, tailwind-merge
// reads `text-title` as a color and drops it next to `text-label`.
const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      text: [
        "tab",
        "cap",
        "foot",
        "sub",
        "headline",
        "title",
        "figure",
        "large",
        "hero",
      ],
      radius: ["card"],
    },
  },
});

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
