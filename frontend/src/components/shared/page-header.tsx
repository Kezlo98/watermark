import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface PageHeaderProps {
  /** Page title, sentence case */
  title: string;
  /** Right-side actions (refresh button, primary CTA, …) */
  actions?: ReactNode;
  /** Optional sub-line under the title */
  description?: ReactNode;
  className?: string;
}

/** Shared page header: sentence-case title with an actions slot on the right. */
export function PageHeader({ title, actions, description, className }: PageHeaderProps) {
  return (
    <div className={cn("flex items-center justify-between gap-4", className)}>
      <div className="min-w-0">
        <h1 className="page-title text-xl sm:text-2xl font-medium text-foreground min-w-0">
          {title}
        </h1>
        {description && (
          <p className="mt-1 text-sm text-foreground-secondary">{description}</p>
        )}
      </div>
      {actions && <div className="shrink-0 flex items-center gap-2">{actions}</div>}
    </div>
  );
}
