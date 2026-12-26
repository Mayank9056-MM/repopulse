import Image from "next/image";
import Link from "next/link";
import { cn } from "@/lib/utils";

/**
 * Official Branch R RepoPulse logo.
 * Uses CSS dark: switching so SSR and client render identically with zero flash.
 */
export function BrandLogo({
  href = "/",
  compact = false,
  className,
}: {
  href?: string | null;
  compact?: boolean;
  className?: string;
}) {
  const width = compact ? 108 : 134;
  const height = compact ? 24 : 30;
  const images = (
    <>
      <Image
        src="/repopulse-brand/logo/repopulse-logo-light.svg"
        alt="RepoPulse"
        width={width}
        height={height}
        priority
        className="h-auto w-auto dark:hidden"
        style={{ width, height: "auto" }}
      />
      <Image
        src="/repopulse-brand/logo/repopulse-logo-dark.svg"
        alt="RepoPulse"
        width={width}
        height={height}
        priority
        className="hidden h-auto w-auto dark:block"
        style={{ width, height: "auto" }}
      />
    </>
  );

  if (!href) {
    return <span className={cn("inline-flex shrink-0 items-center", className)}>{images}</span>;
  }

  return (
    <Link
      href={href}
      aria-label="RepoPulse home"
      className={cn(
        "inline-flex shrink-0 items-center rounded-sm py-1 outline-none focus-visible:ring-2 focus-visible:ring-ring",
        className,
      )}
    >
      {images}
    </Link>
  );
}
