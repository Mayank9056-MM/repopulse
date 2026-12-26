import type { Metadata } from "next";
import { ArrowRightIcon } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { formatDate, formatNumber } from "@/components/shared/format";
import { StateView } from "@/components/shared/state-view";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { EXAMPLE_REPOS, getSiteUrl } from "@/lib/site";
import { AddRepoForm } from "@/modules/repo/components/add-repo-form";
import { VerdictBadge } from "@/modules/repo/components/health-score-card";
import { getTrackedRepos } from "@/modules/repo/repo.queries";

const siteUrl = getSiteUrl();

export const metadata: Metadata = {
  title: "Repositories",
  description: "Browse analyzed GitHub repositories or start a new Databricks analytics sync.",
  ...(siteUrl ? { alternates: { canonical: "/repos" } } : {}),
};

const DATA_STATUS_LABEL = {
  partial: "Partial window",
  insufficient: "< 14d observed",
} as const;

export default function ReposPage() {
  return (
    <div className="flex flex-col gap-10">
      <header className="flex flex-col gap-6 border-b border-border pb-8">
        <div className="flex flex-col gap-2">
          <h1 className="text-3xl font-semibold tracking-[-0.03em] text-foreground sm:text-4xl">
            Repositories
          </h1>
          <p className="max-w-xl text-sm leading-relaxed text-muted-foreground sm:text-[15px]">
            Analyze any public GitHub repository for the last 90 UTC days, or open a snapshot already stored in Databricks Gold.
          </p>
        </div>
        <div className="max-w-2xl">
          <AddRepoForm examples={EXAMPLE_REPOS} hideLabel />
        </div>
      </header>

      <Suspense fallback={<ReposListSkeleton />}>
        <TrackedReposList />
      </Suspense>
    </div>
  );
}

function ReposListSkeleton() {
  return (
    <div className="flex flex-col gap-3" aria-busy="true" aria-label="Loading repositories">
      <Skeleton className="h-5 w-44" />
      <Skeleton className="h-64 w-full rounded-xl" />
    </div>
  );
}

async function TrackedReposList() {
  const repos = await getTrackedRepos();

  if (repos.length === 0) {
    return (
      <StateView
        illustration="empty"
        title="No repositories synced yet"
        description="Submit a public GitHub URL or owner/name above to create your first Bronze → Silver → Gold snapshot."
      />
    );
  }

  return (
    <section className="flex flex-col gap-4" aria-labelledby="tracked-repos-heading">
      <div className="flex items-baseline justify-between gap-2">
        <h2
          id="tracked-repos-heading"
          className="text-base font-semibold tracking-[-0.015em] text-foreground"
        >
          Recently synchronized
        </h2>
        <span className="text-[13px] text-muted-foreground tabular-nums">
          {repos.length} {repos.length === 1 ? "repository" : "repositories"}
        </span>
      </div>

      {/* Desktop / tablet table */}
      <div className="hidden overflow-hidden rounded-xl border border-border bg-card md:block">
        <table className="w-full text-sm">
          <caption className="sr-only">Recently synchronized repositories, newest first</caption>
          <thead className="border-b border-border bg-surface text-xs font-medium text-muted-foreground">
            <tr>
              <th scope="col" className="px-5 py-3 text-left font-medium">Repository</th>
              <th scope="col" className="px-4 py-3 text-left font-medium">Health</th>
              <th scope="col" className="px-4 py-3 text-right font-medium">Score</th>
              <th scope="col" className="px-4 py-3 text-right font-medium">Commits</th>
              <th scope="col" className="px-4 py-3 text-left font-medium">Last commit (UTC)</th>
              <th scope="col" className="px-5 py-3 text-right font-medium">Overview</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/80">
            {repos.map((r) => (
              <tr key={r.repo} className="transition-colors hover:bg-surface/60">
                <td className="px-5 py-4">
                  <div className="flex flex-col gap-1">
                    <Link
                      href={`/repos/${r.repo}`}
                      className="font-mono text-[13px] font-medium text-foreground transition-colors hover:text-emerald-accent"
                    >
                      {r.fullName}
                    </Link>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                      {r.language && <span>{r.language}</span>}
                      {r.activity.status !== "ok" && (
                        <Badge
                          variant="outline"
                          className="h-5 px-2 text-xs font-normal text-muted-foreground"
                        >
                          {DATA_STATUS_LABEL[r.activity.status]}
                        </Badge>
                      )}
                    </div>
                  </div>
                </td>
                <td className="px-4 py-4">
                  {r.health.verdict ? (
                    <VerdictBadge verdict={r.health.verdict} />
                  ) : (
                    <span className="text-[13px] text-muted-foreground">Unscored</span>
                  )}
                </td>
                <td className="px-4 py-4 text-right text-sm font-medium text-foreground tabular-nums">
                  {r.health.score !== null ? r.health.score : "—"}
                </td>
                <td className="px-4 py-4 text-right text-sm font-medium text-foreground tabular-nums">
                  {formatNumber(r.activity.commitsInWindow)}
                </td>
                <td className="px-4 py-4 text-[13px] text-muted-foreground tabular-nums">
                  {formatDate(r.activity.lastCommitAt)}
                </td>
                <td className="px-5 py-4 text-right">
                  <Link
                    href={`/repos/${r.repo}`}
                    aria-label={`Open ${r.fullName}`}
                    className="inline-flex items-center gap-1 text-[13px] font-medium text-emerald-accent transition-colors hover:underline"
                  >
                    Open
                    <ArrowRightIcon className="size-3.5" aria-hidden="true" />
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile card list (prevents horizontal overflow at 360px) */}
      <ul className="grid gap-3 md:hidden">
        {repos.map((r) => (
          <li key={r.repo}>
            <Link
              href={`/repos/${r.repo}`}
              className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4 transition-colors hover:border-border-strong"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate font-mono text-[13px] font-semibold text-foreground">
                    {r.fullName}
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {r.language ?? "Unknown language"}
                    {r.activity.status !== "ok"
                      ? ` · ${DATA_STATUS_LABEL[r.activity.status]}`
                      : ""}
                  </p>
                </div>
                {r.health.verdict ? (
                  <VerdictBadge verdict={r.health.verdict} />
                ) : (
                  <Badge variant="outline" className="h-6 text-xs text-muted-foreground">
                    Unscored
                  </Badge>
                )}
              </div>
              <dl className="grid grid-cols-3 gap-2 border-t border-border/80 pt-3 text-xs">
                <div>
                  <dt className="text-muted-foreground">Score</dt>
                  <dd className="mt-0.5 font-medium text-foreground tabular-nums">
                    {r.health.score !== null ? `${r.health.score} / 100` : "—"}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Commits</dt>
                  <dd className="mt-0.5 font-medium text-foreground tabular-nums">
                    {formatNumber(r.activity.commitsInWindow)}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Last commit</dt>
                  <dd className="mt-0.5 text-foreground tabular-nums">
                    {formatDate(r.activity.lastCommitAt)}
                  </dd>
                </div>
              </dl>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
