import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import type { DataStatus } from "@/modules/repo/repo.schema";

const STATUS_NOTE: Record<Exclude<DataStatus, "ok">, string> = {
  partial: "Partial data",
  insufficient: "Not enough history",
};

export function RepoHeader({ repo, title, active, status }: {
  repo: string; title: string; active: "overview" | "activity"; status?: DataStatus;
}) {
  const tabs = [
    { key: "overview", label: "Overview", href: `/repos/${repo}` },
    { key: "activity", label: "Activity", href: `/repos/${repo}/activity` },
  ];
  return (
    <header className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="text-xl font-semibold break-all">{title}</h1>
        {status && status !== "ok" && <Badge variant="outline">{STATUS_NOTE[status]}</Badge>}
      </div>
      <nav className="flex gap-4 border-b text-sm">
        {tabs.map((tab) => (
          <Link key={tab.key} href={tab.href} aria-current={active === tab.key ? "page" : undefined}
            className="border-b-2 border-transparent pb-2 text-muted-foreground aria-[current=page]:border-primary aria-[current=page]:text-foreground">
            {tab.label}
          </Link>
        ))}
      </nav>
    </header>
  );
}
