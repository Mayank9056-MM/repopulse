import type { Metadata } from "next";
import {
  CalendarIcon,
  CircleDotIcon,
  ClockIcon,
  EyeIcon,
  GitCommitHorizontalIcon,
  GitForkIcon,
  StarIcon,
  UsersIcon,
} from "lucide-react";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import {
  formatCompactNumber,
  formatDate,
  formatDateTime,
  formatDaysLabel,
  formatNumber,
} from "@/components/shared/format";
import { RepoHeader } from "@/components/shared/repo-header";
import { StatCell } from "@/components/shared/stat-card";
import { StateView } from "@/components/shared/state-view";
import { Skeleton } from "@/components/ui/skeleton";
import { getSiteUrl } from "@/lib/site";
import { AddRepoForm } from "@/modules/repo/components/add-repo-form";
import { HealthScoreCard } from "@/modules/repo/components/health-score-card";
import { getRepoOverview } from "@/modules/repo/repo.queries";
import { parseRepoParams } from "@/modules/repo/repo.validation";
import { SyncProgress } from "@/modules/sync/components/sync-progress";

type Props = PageProps<"/repos/[owner]/[repo]">;

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { owner, repo } = await params;
  const parsed = parseRepoParams(owner, repo);
  if (!parsed.ok) {
    return { title: "Repository not found", robots: { index: false, follow: false } };
  }
  const { run } = await searchParams;
  const hasRun = typeof run === "string" && /^\d{1,18}$/.test(run);
  const { key } = parsed.repo;
  const siteUrl = getSiteUrl();

  let title = key;
  let description = `Repository health, commit activity, and contributor trends for ${key}.`;
  let indexable = false;

  if (!hasRun) {
    try {
      const data = await getRepoOverview(key);
      if (data) {
        title = data.fullName;
        description = data.description
          ? `${data.description} — Commit activity and health overview on RepoPulse.`
          : description;
        indexable = data.observation.observedDays > 0;
      }
    } catch {
      // Keep safe fallback metadata if Databricks is temporarily unreachable.
    }
  }

  return {
    title,
    description,
    ...(siteUrl ? { alternates: { canonical: `/repos/${key}` } } : {}),
    robots: indexable && !hasRun ? { index: true, follow: true } : { index: false, follow: false },
  };
}

export default function RepoPage(props: Props) {
  return (
    <Suspense fallback={<OverviewSkeleton />}>
      <Overview {...props} />
    </Suspense>
  );
}

function OverviewSkeleton() {
  return (
    <div className="flex flex-col gap-6" aria-busy="true" aria-label="Loading repository overview">
      <div className="flex flex-col gap-3">
        <Skeleton className="h-4 w-44" />
        <Skeleton className="h-10 w-72 max-w-full" />
        <Skeleton className="h-10 w-56" />
      </div>
      <Skeleton className="h-64 w-full rounded-xl" />
      <Skeleton className="h-28 w-full rounded-xl" />
    </div>
  );
}

async function Overview({ params, searchParams }: Props) {
  const { owner, repo } = await params;
  const parsed = parseRepoParams(owner, repo);
  if (!parsed.ok) notFound();
  const { key } = parsed.repo;
  const { run } = await searchParams;
  const runId = typeof run === "string" && /^\d{1,18}$/.test(run) ? run : null;
  const data = await getRepoOverview(key);

  return (
    <div className="flex flex-col gap-8">
      <RepoHeader
        repo={key}
        title={data?.fullName ?? key}
        active="overview"
        status={data?.activity.status}
        url={data?.url}
        language={data?.language}
        defaultBranch={data?.defaultBranch}
        archived={data?.archived}
      />

      {runId && <SyncProgress key={runId} repo={key} runId={runId} />}

      {!data && !runId && (
        <StateView
          illustration="empty"
          title="Not synced yet"
          description={
            <>
              Run the Databricks pipeline for{" "}
              <span className="font-mono text-xs text-foreground">{key}</span> to compute its 90-day
              commit metrics and Health Score v1.
            </>
          }
        >
          <AddRepoForm defaultValue={key} submitLabel="Sync repository" compact hideLabel />
        </StateView>
      )}

      {data && (
        <>
          {data.description && (
            <p className="-mt-3 max-w-3xl text-[15px] leading-relaxed text-muted-foreground">
              {data.description}
            </p>
          )}

          <HealthScoreCard
            health={data.health}
            observation={data.observation}
            status={data.activity.status}
          />

          {/* Primary activity KPI strip (single unified surface, hairline dividers) */}
          <section aria-labelledby="activity-snapshot-heading" className="flex flex-col gap-3">
            <h2
              id="activity-snapshot-heading"
              className="text-[13px] font-medium text-muted-foreground"
            >
              Development activity ({formatDaysLabel(data.observation.observedDays)} observed)
            </h2>
            <div className="grid divide-y divide-border overflow-hidden rounded-xl border border-border bg-card sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4">
              <StatCell
                label={`Commits (${data.observation.windowDays}d)`}
                value={formatNumber(data.activity.commitsInWindow)}
                hint="Default branch only"
                emphasis
                icon={<GitCommitHorizontalIcon className="size-4" aria-hidden="true" />}
              />
              <StatCell
                label="Active days"
                value={formatNumber(data.activity.activeDays)}
                hint={`of ${formatDaysLabel(data.observation.observedDays)} observed`}
                emphasis
                className="sm:border-l sm:border-border"
                icon={<CalendarIcon className="size-4" aria-hidden="true" />}
              />
              <StatCell
                label="Contributors"
                value={formatNumber(data.activity.authorsInWindow)}
                hint="Distinct commit authors"
                emphasis
                className="sm:border-t sm:border-border lg:border-t-0 lg:border-l"
                icon={<UsersIcon className="size-4" aria-hidden="true" />}
              />
              <StatCell
                label="Last commit"
                value={formatDate(data.activity.lastCommitAt)}
                hint="UTC date in window"
                emphasis
                className="sm:border-t sm:border-l sm:border-border lg:border-t-0"
                icon={<ClockIcon className="size-4" aria-hidden="true" />}
              />
            </div>
          </section>

          {/* Secondary repository metadata (open hairline row — visually quieter than activity) */}
          <section aria-labelledby="repo-metadata-heading" className="flex flex-col gap-3">
            <h2
              id="repo-metadata-heading"
              className="text-[13px] font-medium text-muted-foreground"
            >
              Repository metadata
            </h2>
            <div className="grid grid-cols-2 divide-y divide-border border-y border-border sm:grid-cols-4 sm:divide-y-0">
              <StatCell
                label="Stars"
                value={formatCompactNumber(data.stars)}
                hint={data.stars !== null ? formatNumber(data.stars) : undefined}
                className="px-0 pr-4 sm:px-0 sm:pr-5"
                icon={<StarIcon className="size-4" aria-hidden="true" />}
              />
              <StatCell
                label="Forks"
                value={formatCompactNumber(data.forks)}
                hint={data.forks !== null ? formatNumber(data.forks) : undefined}
                className="border-l border-border px-4 sm:px-5"
                icon={<GitForkIcon className="size-4" aria-hidden="true" />}
              />
              <StatCell
                label="Watchers"
                value={formatCompactNumber(data.watchers)}
                hint={data.watchers !== null ? formatNumber(data.watchers) : undefined}
                className="px-0 pr-4 sm:border-l sm:border-border sm:px-5"
                icon={<EyeIcon className="size-4" aria-hidden="true" />}
              />
              <StatCell
                label="Open issues & PRs"
                value={formatCompactNumber(data.openIssuesAndPrs)}
                tooltip="GitHub's open_issues_count combines open issues and open pull requests."
                hint={
                  data.openIssuesAndPrs !== null ? formatNumber(data.openIssuesAndPrs) : undefined
                }
                className="border-l border-border px-4 sm:px-5"
                icon={<CircleDotIcon className="size-4" aria-hidden="true" />}
              />
            </div>
          </section>

          <footer className="flex flex-wrap items-center justify-between gap-2 text-[13px] text-muted-foreground">
            <span>
              Observed {formatDaysLabel(data.observation.observedDays)} from{" "}
              <span className="text-foreground">{formatDate(data.observation.observedStart)}</span>{" "}
              (UTC)
              {data.createdAt ? ` · Created ${formatDate(data.createdAt)}` : ""}
            </span>
            <span>
              Last synced{" "}
              <span className="text-foreground tabular-nums">
                {formatDateTime(data.lastIngestedAt)}
              </span>
            </span>
          </footer>

          {!runId && (
            <section
              aria-labelledby="refresh-repo-heading"
              className="flex flex-col gap-3 border-t border-border pt-6"
            >
              <div className="flex flex-col gap-0.5">
                <h2 id="refresh-repo-heading" className="text-sm font-medium text-foreground">
                  Refresh repository data
                </h2>
                <p className="text-[13px] text-muted-foreground">
                  Start a new pipeline sync or switch to another public repository.
                </p>
              </div>
              <div className="max-w-2xl">
                <AddRepoForm defaultValue={key} submitLabel="Sync repository" compact hideLabel />
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
