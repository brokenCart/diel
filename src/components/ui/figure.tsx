"use client";

import type { ReactNode } from "react";
import { AnimatedNumber } from "./animated-number";

/** Sets units smaller than the digits: "7h 25m", "1,530 ml". */
export function withSmallUnits(text: string): ReactNode {
  const parts = text.split(/([a-z][a-z ]*)/i).map((part, index) =>
    index % 2 === 1 ? (
      <span key={index} className="text-[0.58em] font-semibold leading-none tracking-normal">
        {part}
      </span>
    ) : (
      part
    )
  );
  return <span className="whitespace-nowrap">{parts}</span>;
}

/** A headline number that counts to its new value. */
export function Figure({
  value,
  format,
}: {
  value: number;
  format: (value: number) => string;
}) {
  return (
    <span className="tabular-nums">
      <AnimatedNumber value={value} format={(v) => withSmallUnits(format(v))} />
    </span>
  );
}
