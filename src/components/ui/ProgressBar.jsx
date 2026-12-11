import * as React from "react";
import { cva } from "class-variance-authority";

import { cn } from "@/lib/utils";

const fillVariants = cva("h-full rounded-full transition-[width] duration-slow ease-standard", {
  variants: {
    tone: {
      brand: "bg-primary",
      success: "bg-success",
      xp: "bg-xp",
      streak: "bg-streak",
      gold: "bg-gold",
    },
  },
  defaultVariants: { tone: "brand" },
});

const trackSizes = { sm: "h-1.5", md: "h-2.5", lg: "h-4" };

/**
 * Accessible progress bar. `value` is clamped to 0–100 and exposed via
 * role="progressbar" so screen readers announce it.
 */
export function ProgressBar({ value = 0, tone, size = "md", label, className }) {
  const pct = Math.min(100, Math.max(0, Number.isFinite(value) ? value : 0));
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(pct)}
      className={cn("w-full overflow-hidden rounded-full bg-muted", trackSizes[size] || trackSizes.md, className)}
    >
      <div className={fillVariants({ tone })} style={{ width: `${pct}%` }} />
    </div>
  );
}
