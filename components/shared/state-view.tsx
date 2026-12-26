import Image from "next/image";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

const ILLUSTRATIONS = {
  empty: { src: "/repopulse-brand/illustrations/empty-repository.svg", alt: "" },
  noActivity: { src: "/repopulse-brand/illustrations/no-activity.svg", alt: "" },
  error: { src: "/repopulse-brand/illustrations/sync-error.svg", alt: "" },
  success: { src: "/repopulse-brand/illustrations/sync-success.svg", alt: "" },
} as const;

export function StateView({
  illustration,
  title,
  description,
  children,
  bordered = true,
  className,
}: {
  illustration: keyof typeof ILLUSTRATIONS;
  title: string;
  description: ReactNode;
  children?: ReactNode;
  bordered?: boolean;
  className?: string;
}) {
  const asset = ILLUSTRATIONS[illustration];
  return (
    <section
      className={cn(
        "rp-fade-up flex w-full flex-col items-center justify-center px-6 py-14 text-center",
        bordered && "rounded-xl border border-border bg-card/50",
        className,
      )}
    >
      <Image
        src={asset.src}
        alt={asset.alt}
        width={220}
        height={165}
        className="mb-5 h-auto w-44 max-w-full sm:w-52"
      />
      <h2 className="text-xl font-semibold tracking-[-0.02em] text-foreground">{title}</h2>
      <p className="mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">{description}</p>
      {children && (
        <div className="mt-6 flex w-full max-w-lg flex-col items-center gap-3">{children}</div>
      )}
    </section>
  );
}
