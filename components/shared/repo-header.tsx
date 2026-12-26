import {
  ActivityIcon,
  AlertTriangleIcon,
  ArchiveIcon,
  ArrowUpRightIcon,
  ChevronRightIcon,
  Code2Icon,
  GitBranchIcon,
  LayoutDashboardIcon,
} from "lucide-react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { DataStatus } from "@/modules/repo/repo.schema";

const STATUS_META: Record<Exclude<DataStatus, "ok">, { label: string; className: string }> = {
  partial: {
    label: "Partial window",
    className: "border-warning/35 bg-warning/10 text-warning",
  },
  insufficient: {
    label: "< 14 days observed",
    className: "border-border-strong/60 bg-elevated text-muted-foreground",
  },
};

export function RepoHeader({
  repo,
  title,
  active,
  status,
  url,
  language,
  defaultBranch,
  archived,
}: {
  repo: string;
  title: string;
  active: "overview" | "activity";
  status?: DataStatus;
  url?: string | null;
  language?: string | null;
  defaultBranch?: string | null;
  archived?: boolean;
}) {
  const tabs = [
    { key: "overview", label: "Overview", href: `/repos/${repo}`, icon: LayoutDashboardIcon },
    { key: "activity", label: "Activity", href: `/repos/${repo}/activity`, icon: ActivityIcon },
  ] as const;

  return (
    <header className="flex flex-col gap-5">
      <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-[13px] text-muted-foreground">
        <Link href="/repos" className="transition-colors hover:text-foreground">
          Repositories
        </Link>
        <ChevronRightIcon className="size-3.5 opacity-60" aria-hidden="true" />
        <span className="truncate font-mono text-xs text-foreground">{repo}</span>
      </nav>

      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 flex-col gap-2">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-3xl font-semibold tracking-[-0.03em] break-all text-foreground sm:text-[34px] sm:leading-tight">
              {title}
            </h1>
            {archived && (
              <Badge variant="outline" className="h-6 border-warning/40 bg-warning/10 px-2.5 text-xs text-warning">
                <ArchiveIcon className="size-3" aria-hidden="true" />
                Archived
              </Badge>
            )}
            {status && status !== "ok" && (
              <Badge variant="outline" className={cn("h-6 px-2.5 text-xs", STATUS_META[status].className)}>
                <AlertTriangleIcon className="size-3" aria-hidden="true" />
                {STATUS_META[status].label}
              </Badge>
            )}
          </div>
          {(language || defaultBranch) && (
            <div className="flex flex-wrap items-center gap-4 text-[13px] text-muted-foreground">
              {language && (
                <span className="inline-flex items-center gap-1.5">
                  <Code2Icon className="size-3.5 text-emerald-accent" aria-hidden="true" />
                  {language}
                </span>
              )}
              {defaultBranch && (
                <span className="inline-flex items-center gap-1.5 font-mono text-xs">
                  <GitBranchIcon className="size-3.5" aria-hidden="true" />
                  {defaultBranch}
                </span>
              )}
            </div>
          )}
        </div>

        {url && (
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-md border border-border-strong/50 bg-transparent px-3 text-[13px] font-medium text-foreground transition-colors hover:border-border-strong hover:bg-elevated focus-visible:ring-2 focus-visible:ring-ring"
          >
            GitHub
            <ArrowUpRightIcon className="size-3.5 text-muted-foreground" aria-hidden="true" />
          </a>
        )}
      </div>

      <nav aria-label="Repository sections" className="flex gap-5 border-b border-border">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = active === tab.key;
          return (
            <Link
              key={tab.key}
              href={tab.href}
              aria-current={isActive ? "page" : undefined}
              className={cn(
                "-mb-px inline-flex min-h-10 items-center gap-2 border-b-2 pb-2.5 text-sm font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
                isActive
                  ? "border-emerald-accent text-foreground"
                  : "border-transparent text-muted-foreground hover:text-foreground",
              )}
            >
              <Icon className="size-4" aria-hidden="true" />
              {tab.label}
            </Link>
          );
        })}
      </nav>
    </header>
  );
}
