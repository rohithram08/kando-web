import * as React from "react";
import { cva } from "class-variance-authority";

import { cn } from "@/lib/utils";

// Token-only status pill. Replaces the old .badge-* CSS classes (hardcoded hex,
// separate dark overrides). Colours come from semantic tokens, so dark mode is free.
const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-2xs font-semibold tabular-nums whitespace-nowrap",
  {
    variants: {
      tone: {
        neutral: "border-border bg-muted text-muted-foreground",
        brand: "border-primary/20 bg-primary/10 text-primary",
        success: "border-success/25 bg-success/10 text-success",
        warning: "border-warning/30 bg-warning/15 text-warning",
        danger: "border-destructive/25 bg-destructive/10 text-destructive",
        info: "border-info/25 bg-info/10 text-info",
        xp: "border-xp/25 bg-xp/10 text-xp",
        streak: "border-streak/25 bg-streak/10 text-streak",
        gold: "border-gold/30 bg-gold/15 text-gold",
      },
    },
    defaultVariants: { tone: "neutral" },
  },
);

const Badge = React.forwardRef(({ className, tone, ...props }, ref) => (
  <span ref={ref} className={cn(badgeVariants({ tone }), className)} {...props} />
));
Badge.displayName = "Badge";

export { Badge, badgeVariants };
