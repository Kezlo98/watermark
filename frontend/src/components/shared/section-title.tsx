import type { ElementType, ReactNode } from "react";
import { cn } from "@/lib/utils";

interface SectionTitleProps {
  children: ReactNode;
  as?: ElementType;
  className?: string;
}

export function SectionTitle({ children, as: Tag = "h2", className }: SectionTitleProps) {
  return (
    <Tag className={cn("text-sm font-medium text-foreground-secondary", className)}>
      {children}
    </Tag>
  );
}
