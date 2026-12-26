import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { formatDate, formatNumber } from "@/components/shared/format";
import { RepoHeader } from "@/components/shared/repo-header";
import { StatCard } from "@/components/shared/stat-card";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import { ActivityChart } from "@/modules/activity/components/activity-chart";
import { getActivity } from "@/modules/activity/activity.queries";
import { parseRepoParams } from "@/modules/repo/repo.validation";

type Props = PageProps<"/repos/[owner]/[repo]/activity">;

export default function ActivityPage(props: Props) {
  return (
    <Suspense fallback={<Skeleton className="h-96" />}>
      <Activity {...props} />
    </Suspense>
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
      <Empty>
        <EmptyHeader>
          <EmptyTitle>Not synced yet</EmptyTitle>
          <EmptyDescription><Link href={`/repos/${key}`}>Sync {key}</Link> to see its activity.</EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <RepoHeader repo={key} title={key} active="activity" status={data.status} />
      <p className="text-xs text-muted-foreground">
        {data.observation.observedDays} of {data.observation.windowDays} days observed, from {formatDate(data.observation.observedStart)} (UTC). Default branch only.
      </p>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatCard label="Commits" value={formatNumber(data.totals.commits)} />
        <StatCard label="Active days" value={formatNumber(data.totals.activeDays)} />
        <StatCard label="Authors" value={formatNumber(data.totals.authors)} />
        <StatCard label="Last commit" value={formatDate(data.totals.lastCommitAt)} />
      </div>
      <ActivityChart title="Commits per day" days={data.days} metric="commits" label="Commits" />
      <ActivityChart title="Active authors per day" days={data.days} metric="authors" label="Authors" />
      <div className="max-h-80 overflow-auto rounded-lg border">
        <table className="w-full text-sm tabular-nums">
          <caption className="sr-only">Daily activity, newest first</caption>
          <thead className="sticky top-0 bg-background">
            <tr className="border-b text-muted-foreground">
              {["Day", "Commits", "Authors", "Merges"].map((h) => (
                <th key={h} scope="col" className="p-2 text-left font-medium">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {[...data.days].reverse().map((d) => (
              <tr key={d.day} className="border-b last:border-0">
                <td className="p-2">{d.day}</td>
                <td className="p-2">{d.commits}</td>
                <td className="p-2">{d.authors}</td>
                <td className="p-2">{d.mergeCommits}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
