import { InfoIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

/**
 * Calm editorial KPI cell. Uses Geist with tabular figures (not chunky monospace)
 * so both counts and UTC dates scan effortlessly.
 */
export function StatCell({
  label,
  value,
  hint,
  tooltip,
  icon,
  emphasis = false,
  className,
}: {
  label: string;
  value: string;
  hint?: string;
  tooltip?: string;
  icon?: ReactNode;
  emphasis?: boolean;
  className?: string;
}) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-2 px-5 py-4", className)}>
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-[13px] font-medium text-muted-foreground">
          {label}
          {tooltip && (
            <Tooltip>
              <TooltipTrigger
                render={
                  <button
                    type="button"
                    aria-label={`About ${label}`}
                    className="inline-flex rounded-sm text-muted-foreground/80 transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
                  />
                }
              >
                <InfoIcon className="size-3.5" />
              </TooltipTrigger>
              <TooltipContent side="top" className="max-w-xs leading-relaxed">
                {tooltip}
              </TooltipContent>
            </Tooltip>
          )}
        </span>
        {icon && <span className="shrink-0 text-muted-foreground/70">{icon}</span>}
      </div>
      <div className="flex flex-col gap-0.5">
        <p
          className={cn(
            "font-sans font-semibold tracking-[-0.025em] text-foreground tabular-nums",
            emphasis ? "text-[26px] leading-tight" : "text-xl leading-snug",
          )}
        >
          {value}
        </p>
        {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
      </div>
    </div>
  );
}
