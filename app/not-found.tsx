import Link from "next/link";
import { SiteFooter } from "@/components/shared/site-footer";
import { SiteHeader } from "@/components/shared/site-header";
import { StateView } from "@/components/shared/state-view";

export default function NotFound() {
  return (
    <div className="flex min-h-full flex-col bg-background">
      <SiteHeader />
      <main
        id="main-content"
        className="mx-auto flex w-full max-w-3xl flex-1 items-center px-4 py-16 sm:px-6"
      >
        <StateView
          illustration="empty"
          bordered={false}
          title="Page or repository not found"
          description="The page you requested doesn’t exist, or the repository path isn’t a valid public GitHub owner/name."
        >
          <div className="flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/"
              className="inline-flex h-10 items-center justify-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:ring-2 focus-visible:ring-ring"
            >
              Return home
            </Link>
            <Link
              href="/repos"
              className="inline-flex h-10 items-center justify-center rounded-md border border-border-strong/60 bg-elevated px-4 text-sm font-medium text-foreground transition-colors hover:bg-surface focus-visible:ring-2 focus-visible:ring-ring"
            >
              Browse Repositories
            </Link>
          </div>
        </StateView>
      </main>
      <SiteFooter />
    </div>
  );
}
