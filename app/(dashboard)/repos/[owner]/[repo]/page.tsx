import { notFound } from "next/navigation";
import { Suspense } from "react";
import { formatDate, formatDateTime, formatNumber } from "@/components/shared/format";
import { RepoHeader } from "@/components/shared/repo-header";
import { StatCard } from "@/components/shared/stat-card";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import { AddRepoForm } from "@/modules/repo/components/add-repo-form";
import { HealthScoreCard } from "@/modules/repo/components/health-score-card";
import { getRepoOverview } from "@/modules/repo/repo.queries";
import { parseRepoParams } from "@/modules/repo/repo.validation";
import { SyncProgress } from "@/modules/sync/components/sync-progress";

type Props = PageProps<"/repos/[owner]/[repo]">;

export default function RepoPage(props: Props) {
  return (
    <Suspense fallback={<Skeleton className="h-64" />}>
      <Overview {...props} />
    </Suspense>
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
    <div className="flex flex-col gap-4">
      <RepoHeader repo={key} title={data?.fullName ?? key} active="overview" status={data?.activity.status} />
      {runId && <SyncProgress key={runId} repo={key} runId={runId} />}
      {!data && !runId && (
        <Empty>
          <EmptyHeader>
            <EmptyTitle>Not synced yet</EmptyTitle>
            <EmptyDescription>Sync this repository to see its metrics.</EmptyDescription>
          </EmptyHeader>
          <EmptyContent><AddRepoForm defaultValue={key} /></EmptyContent>
        </Empty>
      )}
      {data && (
        <>
          {data.description && <p className="text-sm text-muted-foreground">{data.description}</p>}
          <HealthScoreCard health={data.health} observation={data.observation} status={data.activity.status} />
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <StatCard label="Stars" value={formatNumber(data.stars)} />
            <StatCard label="Forks" value={formatNumber(data.forks)} />
            <StatCard label="Open issues and PRs" value={formatNumber(data.openIssuesAndPrs)} />
            <StatCard label={`Commits, ${data.observation.windowDays} days`} value={formatNumber(data.activity.commitsInWindow)} />
          </div>
          <p className="text-xs text-muted-foreground">
            Observed {data.observation.observedDays} days from {formatDate(data.observation.observedStart)}.
            Last synced {formatDateTime(data.lastIngestedAt)}.
          </p>
          {!runId && <AddRepoForm defaultValue={key} />}
        </>
      )}
    </div>
  );
}
