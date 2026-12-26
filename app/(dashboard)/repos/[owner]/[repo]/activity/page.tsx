import type { Metadata } from "next";
import {
  AlertTriangleIcon,
  CalendarIcon,
  ClockIcon,
  GitCommitHorizontalIcon,
  InfoIcon,
  UsersIcon,
} from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import {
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
import { getActivity } from "@/modules/activity/activity.queries";
import { ActivityChart } from "@/modules/activity/components/activity-chart";
import { parseRepoParams } from "@/modules/repo/repo.validation";

type Props = PageProps<"/repos/[owner]/[repo]/activity">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { owner, repo } = await params;
  const parsed = parseRepoParams(owner, repo);
  if (!parsed.ok) {
    return { title: "Activity not found", robots: { index: false, follow: false } };
  }
  const { key } = parsed.repo;
  const siteUrl = getSiteUrl();
  let indexable = false;

  try {
    const data = await getActivity(key);
    indexable = Boolean(data && data.days.length > 0);
  } catch {
    // Keep safe fallback metadata if Databricks is temporarily unreachable.
  }

  return {
    title: `${key} activity`,
    description: `Daily UTC commits, active authors, and merge commits for ${key}.`,
    ...(siteUrl ? { alternates: { canonical: `/repos/${key}/activity` } } : {}),
    robots: indexable ? { index: true, follow: true } : { index: false, follow: false },
  };
}

export default function ActivityPage(props: Props) {
  return (
    <Suspense fallback={<ActivitySkeleton />}>
      <Activity {...props} />
    </Suspense>
  );
}

function ActivitySkeleton() {
  return (
    <div className="flex flex-col gap-6" aria-busy="true" aria-label="Loading daily activity">
      <div className="flex flex-col gap-3">
        <Skeleton className="h-4 w-44" />
        <Skeleton className="h-10 w-72 max-w-full" />
        <Skeleton className="h-10 w-56" />
      </div>
      <Skeleton className="h-28 w-full rounded-xl" />
      <Skeleton className="h-72 w-full rounded-xl" />
      <Skeleton className="h-72 w-full rounded-xl" />
    </div>
  );
}

async function Activity({ params }: Props) {
  const { owner, repo } = await params;
  const parsed = parseRepoParams(owner, repo);
  if (!parsed.ok) notFound();
  const { key } = parsed.repo;
  const data = await getActivity(key);

  if (!data) {
    return (
      <div className="flex flex-col gap-8">
        <RepoHeader repo={key} title={key} active="activity" />
        <StateView
          illustration="empty"
          title="Not synced yet"
          description={
            <>
              Synchronize <span className="font-mono text-xs text-foreground">{key}</span> first to
              view its daily UTC commit and contributor timeline.
            </>
          }
        >
          <Link
            href={`/repos/${key}`}
            className="inline-flex h-10 items-center justify-center rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Go to repository overview
          </Link>
        </StateView>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-8">
      <RepoHeader repo={key} title={data.repo} active="activity" status={data.status} />

      <div className="flex flex-wrap items-center justify-between gap-2 text-[13px] text-muted-foreground">
        <span className="inline-flex items-start gap-2">
          {data.status === "ok" ? (
            <InfoIcon
              className="mt-0.5 size-3.5 shrink-0 text-emerald-accent"
              aria-hidden="true"
            />
          ) : (
            <AlertTriangleIcon
              className="mt-0.5 size-3.5 shrink-0 text-warning"
              aria-hidden="true"
            />
          )}
          <span>
            <span className="font-medium text-foreground tabular-nums">
              {data.observation.observedDays}
            </span>{" "}
            of{" "}
            <span className="font-medium text-foreground tabular-nums">
              {data.observation.windowDays}
            </span>{" "}
            days observed from{" "}
            <span className="text-foreground">{formatDate(data.observation.observedStart)}</span>{" "}
            (UTC) · Default branch only.
            {data.status === "partial"
              ? " GitHub's page cap was reached; unobserved older days are omitted."
              : data.status === "insufficient"
                ? " Fewer than 14 days are available; missing history is never plotted as zero."
                : ""}
          </span>
        </span>
        <span className="tabular-nums">Updated {formatDateTime(data.lastIngestedAt)}</span>
      </div>

      {/* Unified KPI strip */}
      <div className="grid divide-y divide-border overflow-hidden rounded-xl border border-border bg-card sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4">
        <StatCell
          label="Total commits"
          value={formatNumber(data.totals.commits)}
          hint={`across ${formatDaysLabel(data.observation.observedDays)}`}
          emphasis
          icon={<GitCommitHorizontalIcon className="size-4" aria-hidden="true" />}
        />
        <StatCell
          label="Active days"
          value={formatNumber(data.totals.activeDays)}
          hint="UTC days with ≥ 1 commit"
          emphasis
          className="sm:border-l sm:border-border"
          icon={<CalendarIcon className="size-4" aria-hidden="true" />}
        />
        <StatCell
          label="Contributors"
          value={formatNumber(data.totals.authors)}
          hint="Distinct authors in window"
          emphasis
          className="sm:border-t sm:border-border lg:border-t-0 lg:border-l"
          icon={<UsersIcon className="size-4" aria-hidden="true" />}
        />
        <StatCell
          label="Last commit"
          value={formatDate(data.totals.lastCommitAt)}
          hint="UTC date in window"
          emphasis
          className="sm:border-t sm:border-l sm:border-border lg:border-t-0"
          icon={<ClockIcon className="size-4" aria-hidden="true" />}
        />
      </div>

      {data.days.length === 0 ? (
        <StateView
          illustration="noActivity"
          title="No observed UTC days yet"
          description="This repository has 0 trustworthy observed days inside the current window (for example, it may be very new or hit GitHub's pagination cap today). Missing data is left blank instead of plotted as zero."
        >
          <Link
            href={`/repos/${key}`}
            className="inline-flex h-10 items-center justify-center rounded-lg border border-border-strong/60 bg-elevated px-4 text-sm font-medium text-foreground transition-colors hover:bg-surface"
          >
            Back to overview
          </Link>
        </StateView>
      ) : (
        <>
          <ActivityChart
            title="Commits per day"
            description="Verified daily commits on the default branch (UTC). Zero bars indicate real inactivity."
            days={data.days}
            metric="commits"
            label="Commits"
          />

          <ActivityChart
            title="Active contributors per day"
            description="Distinct commit authors per observed UTC day."
            days={data.days}
            metric="authors"
            label="Authors"
          />

          <section aria-labelledby="daily-table-heading" className="flex flex-col gap-3">
            <div className="flex items-baseline justify-between gap-2">
              <h2
                id="daily-table-heading"
                className="text-base font-semibold tracking-[-0.015em] text-foreground"
              >
                Daily breakdown
              </h2>
              <span className="text-[13px] text-muted-foreground">Newest first · UTC</span>
            </div>

            {/* Desktop / tablet table */}
            <div className="hidden max-h-96 overflow-auto rounded-xl border border-border bg-card sm:block">
              <table className="w-full text-sm">
                <caption className="sr-only">Daily repository activity in UTC, newest first</caption>
                <thead className="sticky top-0 z-10 border-b border-border bg-surface text-xs font-medium text-muted-foreground">
                  <tr>
                    <th scope="col" className="px-5 py-3 text-left font-medium">Day (UTC)</th>
                    <th scope="col" className="px-4 py-3 text-right font-medium">Commits</th>
                    <th scope="col" className="px-4 py-3 text-right font-medium">Authors</th>
                    <th scope="col" className="px-5 py-3 text-right font-medium">Merges</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/80 tabular-nums">
                  {[...data.days].reverse().map((d) => (
                    <tr key={d.day} className="transition-colors hover:bg-surface/60">
                      <td className="px-5 py-2.5 font-mono text-[13px] text-foreground">{d.day}</td>
                      <td className="px-4 py-2.5 text-right text-foreground">
                        {formatNumber(d.commits)}
                      </td>
                      <td className="px-4 py-2.5 text-right text-muted-foreground">
                        {formatNumber(d.authors)}
                      </td>
                      <td className="px-5 py-2.5 text-right text-muted-foreground">
                        {formatNumber(d.mergeCommits)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile stacked cards */}
            <ul className="grid max-h-96 gap-2 overflow-auto sm:hidden">
              {[...data.days].reverse().map((d) => (
                <li
                  key={d.day}
                  className="flex items-center justify-between gap-3 rounded-lg border border-border bg-card px-3.5 py-2.5 text-xs"
                >
                  <span className="font-mono font-medium text-foreground">{d.day}</span>
                  <div className="flex items-center gap-3 tabular-nums text-muted-foreground">
                    <span>
                      <strong className="font-medium text-foreground">{d.commits}</strong> c
                    </span>
                    <span>
                      <strong className="font-medium text-foreground">{d.authors}</strong> a
                    </span>
                    <span>
                      <strong className="font-medium text-foreground">{d.mergeCommits}</strong> m
                    </span>
                  </div>
                </li>
              ))}
            </ul>
            <p className="text-xs text-muted-foreground sm:hidden">
              c = commits · a = authors · m = merges
            </p>
          </section>
        </>
      )}
    </div>
  );
}
