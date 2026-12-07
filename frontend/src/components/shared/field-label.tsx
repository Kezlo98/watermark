import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

export function FieldLabel({ className, ...props }: ComponentProps<"label">) {
  return (
    <label
      className={cn("block mb-1.5 text-sm font-medium text-foreground-secondary", className)}
      {...props}
    />
  );
}
