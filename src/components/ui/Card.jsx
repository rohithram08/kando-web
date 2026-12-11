import * as React from "react";

import { cn } from "@/lib/utils";

// Canonical surface. Uses semantic tokens only: bg-card/border/shadow all adapt to the theme.
const Card = React.forwardRef(({ className, interactive = false, ...props }, ref) => (
  <div
    ref={ref}
    className={cn(
      "rounded-card border border-border bg-card text-card-foreground shadow-card",
      interactive &&
        "cursor-pointer transition-[transform,box-shadow] duration-base ease-standard hover:-translate-y-0.5 hover:shadow-card-md",
      className,
    )}
    {...props}
  />
));
Card.displayName = "Card";

const CardHeader = ({ className, ...props }) => (
  <div className={cn("flex flex-col gap-1 p-5 pb-3", className)} {...props} />
);
const CardTitle = ({ className, ...props }) => (
  <h3 className={cn("text-base font-bold leading-tight tracking-tight", className)} {...props} />
);
const CardDescription = ({ className, ...props }) => (
  <p className={cn("text-sm text-muted-foreground", className)} {...props} />
);
const CardContent = ({ className, ...props }) => <div className={cn("p-5 pt-0", className)} {...props} />;

export { Card, CardHeader, CardTitle, CardDescription, CardContent };
