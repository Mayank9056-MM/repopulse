import { Suspense } from "react";
import { BrandLogo } from "./brand-logo";
import { HeaderNav, HeaderNavFallback } from "./header-nav";
import { ThemeToggle } from "./theme-toggle";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-border/80 bg-background/95 backdrop-blur-sm">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-2 px-4 sm:gap-3 sm:px-6">
        <div className="flex min-w-0 items-center gap-3 sm:gap-7">
          <BrandLogo className="w-[112px] sm:w-[134px] [&_img]:w-full!" />
          <nav aria-label="Primary" className="flex items-center gap-0.5 sm:gap-1">
            <Suspense fallback={<HeaderNavFallback />}>
              <HeaderNav />
            </Suspense>
          </nav>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
