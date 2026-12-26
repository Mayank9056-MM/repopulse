import Link from "next/link";
import { BrandLogo } from "./brand-logo";

export function SiteFooter() {
  return (
    <footer className="mt-auto border-t border-border/80 bg-background">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-10 sm:flex-row sm:items-end sm:justify-between sm:px-6">
        <div className="flex flex-col gap-2.5">
          <BrandLogo compact />
          <p className="max-w-lg text-[13px] leading-relaxed text-muted-foreground">
            Public GitHub repository health and commit analytics on a{" "}
            <span className="whitespace-nowrap">Bronze → Silver → Gold</span> Databricks pipeline.
            Default branch only, UTC observation windows.
          </p>
        </div>
        <nav
          aria-label="Footer"
          className="flex flex-wrap items-center gap-6 text-[13px] text-muted-foreground"
        >
          <Link href="/" className="transition-colors hover:text-foreground">
            Analyze
          </Link>
          <Link href="/repos" className="transition-colors hover:text-foreground">
            Repositories
          </Link>
        </nav>
      </div>
    </footer>
  );
}
