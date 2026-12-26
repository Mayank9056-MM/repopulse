import type { Metadata } from "next";
import { ArrowRightIcon } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { SiteFooter } from "@/components/shared/site-footer";
import { SiteHeader } from "@/components/shared/site-header";
import { EXAMPLE_REPOS, getSiteUrl, SITE_DESCRIPTION, SITE_NAME, SITE_TAGLINE } from "@/lib/site";
import { AddRepoForm } from "@/modules/repo/components/add-repo-form";

const siteUrl = getSiteUrl();

export const metadata: Metadata = {
  title: `${SITE_NAME} — ${SITE_TAGLINE}`,
  description: SITE_DESCRIPTION,
  ...(siteUrl ? { alternates: { canonical: "/" } } : {}),
};

const PIPELINE_STEPS = [
  {
    layer: "Bronze",
    accent: "bg-[#B7825A]",
    title: "Raw GitHub ingestion",
    text: "Captures repository metadata and up to 90 days of default-branch commits bounded in UTC.",
  },
  {
    layer: "Silver",
    accent: "bg-[#B9C2C9]",
    title: "Normalized & deduplicated",
    text: "Removes duplicate SHAs from pagination shifts, standardizes UTC timestamps, and normalizes missing authors.",
  },
  {
    layer: "Gold",
    accent: "bg-[#D4B25A]",
    title: "Quality-aware analytics",
    text: "Publishes daily UTC activity, explicit observation bounds, and deterministic Health Score v1 factors.",
  },
] as const;

const SCORE_FACTORS = [
  { label: "Recency", points: "30", desc: "Full points within 7 days of last commit; linear decay to 0 at 90 days." },
  { label: "Consistency", points: "30", desc: "Share of observed UTC days with commits; 50%+ active earns full points." },
  { label: "Commit volume", points: "25", desc: "Log-scaled 30-day rate so shorter observation windows stay comparable." },
  { label: "Contributors", points: "15", desc: "Log-scaled distinct authors; gentle cap avoids penalizing small focused tools." },
] as const;

const VERDICTS = [
  ["Active", "80–100"],
  ["Healthy", "60–79"],
  ["Slowing", "35–59"],
  ["Dormant", "1–34"],
  ["Inactive", "0"],
  ["Archived", "Separate"],
] as const;

export default function HomePage() {
  return (
    <div className="flex min-h-full flex-col bg-background">
      <SiteHeader />

      <main id="main-content" className="flex-1">
        {/* Hero */}
        <section className="relative overflow-hidden border-b border-border bg-background">
          <div className="pointer-events-none absolute inset-0 hidden lg:block">
            <Image
              src="/repopulse-brand/hero/hero-desktop.webp"
              alt=""
              fill
              priority
              sizes="100vw"
              className="object-cover object-[78%_center] opacity-95"
            />
            <div className="absolute inset-0 bg-linear-to-r from-background via-background/78 to-background/15" />
            <div className="absolute inset-0 bg-linear-to-t from-background/90 via-transparent to-background/30" />
          </div>

          <div className="relative mx-auto grid max-w-6xl gap-10 px-4 py-16 sm:px-6 sm:py-24 lg:grid-cols-12 lg:items-center lg:py-28">
            <div className="rp-fade-up flex flex-col gap-6 lg:col-span-7">
              <p className="text-[13px] font-medium text-emerald-accent">
                Repository health intelligence
              </p>

              <h1 className="max-w-2xl text-[42px] leading-[1.03] font-semibold tracking-[-0.04em] text-balance text-foreground sm:text-6xl lg:text-[68px]">
                Is this repository still alive?
              </h1>

              <p className="max-w-lg text-base leading-[1.6] text-muted-foreground sm:text-[17px]">
                Inspect verified commit activity, active contributors, and a transparent Health Score before depending on or contributing to a public GitHub repository.
              </p>

              <div className="max-w-xl pt-1">
                <AddRepoForm examples={EXAMPLE_REPOS} hideLabel />
              </div>

              <div className="flex flex-col gap-2 pt-1 text-[13px] text-muted-foreground sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-4">
                <span>90-day UTC window</span>
                <span aria-hidden="true" className="hidden text-border-strong sm:inline">·</span>
                <span>Missing days never counted as zero</span>
                <span aria-hidden="true" className="hidden text-border-strong sm:inline">·</span>
                <Link
                  href="/repos"
                  className="inline-flex w-fit items-center gap-1 font-medium text-foreground transition-colors hover:text-emerald-accent"
                >
                  Browse synced repos
                  <ArrowRightIcon className="size-3.5" aria-hidden="true" />
                </Link>
              </div>
            </div>

            <div className="lg:hidden">
              <div className="overflow-hidden rounded-xl border border-border bg-card">
                <Image
                  src="/repopulse-brand/hero/hero-mobile.webp"
                  alt="Commit graph and daily activity preview"
                  width={1080}
                  height={1350}
                  priority
                  sizes="(max-width: 1024px) 100vw, 480px"
                  className="h-auto w-full object-cover"
                />
              </div>
            </div>
          </div>
        </section>

        {/* Medallion pipeline */}
        <section className="border-b border-border bg-surface/30">
          <div className="mx-auto flex max-w-6xl flex-col gap-12 px-4 py-20 sm:px-6 sm:py-24">
            <div className="flex max-w-2xl flex-col gap-3">
              <p className="text-[13px] font-medium text-emerald-accent">How it works</p>
              <h2 className="text-3xl leading-[1.15] font-semibold tracking-[-0.03em] text-foreground sm:text-4xl">
                Auditable analytics from Bronze to Gold.
              </h2>
              <p className="text-base leading-[1.6] text-muted-foreground">
                Next.js validates your input, triggers a Databricks pipeline job, and reads processed Gold tables via parameterized SQL.
              </p>
            </div>

            <div className="overflow-hidden rounded-xl border border-border bg-card/80 p-3 sm:p-6">
              <Image
                src="/repopulse-brand/illustrations/data-pipeline.svg"
                alt="Bronze raw ingestion flows into Silver transformation and Gold analytics"
                width={1200}
                height={480}
                className="h-auto w-full"
              />
            </div>

            <ol className="grid gap-8 border-t border-border pt-8 md:grid-cols-3 md:gap-10">
              {PIPELINE_STEPS.map((step) => (
                <li key={step.layer} className="flex flex-col gap-2.5">
                  <div className="flex items-center gap-2.5">
                    <span className={`h-1.5 w-5 rounded-full ${step.accent}`} aria-hidden="true" />
                    <span className="text-xs font-medium text-muted-foreground">{step.layer}</span>
                  </div>
                  <h3 className="text-base font-semibold tracking-[-0.01em] text-foreground">
                    {step.title}
                  </h3>
                  <p className="max-w-sm text-sm leading-relaxed text-muted-foreground">
                    {step.text}
                  </p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Transparent Health Score */}
        <section className="border-b border-border bg-background">
          <div className="mx-auto grid max-w-6xl gap-12 px-4 py-20 sm:px-6 sm:py-24 lg:grid-cols-12 lg:items-start">
            <div className="flex flex-col gap-5 lg:col-span-5">
              <p className="text-[13px] font-medium text-emerald-accent">
                Health Score <span className="font-mono text-xs">v1</span>
              </p>
              <h2 className="text-3xl leading-[1.15] font-semibold tracking-[-0.03em] text-foreground sm:text-4xl">
                Transparent scoring, never a black box.
              </h2>
              <p className="max-w-md text-base leading-[1.6] text-muted-foreground">
                Computed deterministically in PySpark Gold from default-branch commits only. Repositories that are archived or have fewer than 14 observed UTC days never receive a numeric score.
              </p>
              <dl className="grid grid-cols-2 gap-x-6 gap-y-2.5 border-t border-border pt-5 text-[13px] sm:grid-cols-3 lg:grid-cols-2">
                {VERDICTS.map(([label, range]) => (
                  <div key={label} className="flex items-baseline justify-between gap-2">
                    <dt className="font-medium text-foreground">{label}</dt>
                    <dd className="font-mono text-xs text-muted-foreground tabular-nums">{range}</dd>
                  </div>
                ))}
              </dl>
            </div>

            <dl className="divide-y divide-border border-t border-border lg:col-span-7">
              {SCORE_FACTORS.map((factor) => (
                <div
                  key={factor.label}
                  className="grid gap-1.5 py-5 sm:grid-cols-12 sm:items-baseline sm:gap-4"
                >
                  <dt className="text-[15px] font-semibold text-foreground sm:col-span-4">
                    {factor.label}
                  </dt>
                  <dd className="text-sm leading-relaxed text-muted-foreground sm:col-span-6">
                    {factor.desc}
                  </dd>
                  <dd className="font-mono text-xs font-medium text-emerald-accent tabular-nums sm:col-span-2 sm:text-right">
                    {factor.points} pts
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        {/* Product previews */}
        <section className="bg-surface/30">
          <div className="mx-auto grid max-w-6xl gap-10 px-4 py-20 sm:px-6 sm:py-24 md:grid-cols-2 md:gap-12">
            <article className="flex flex-col gap-5">
              <div className="overflow-hidden rounded-xl border border-border bg-card p-3">
                <Image
                  src="/repopulse-brand/illustrations/repository-intelligence.svg"
                  alt="Repository overview and health breakdown preview"
                  width={800}
                  height={600}
                  className="h-auto w-full"
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <h2 className="text-lg font-semibold tracking-[-0.015em] text-foreground">
                  Overview built for clear decisions
                </h2>
                <p className="max-w-md text-sm leading-relaxed text-muted-foreground">
                  Verdict, factor breakdown, stars, forks, watchers, open issues & PRs, default branch, and freshness in one calm screen.
                </p>
              </div>
            </article>

            <article className="flex flex-col gap-5">
              <div className="overflow-hidden rounded-xl border border-border bg-card p-3">
                <Image
                  src="/repopulse-brand/illustrations/activity-analytics.svg"
                  alt="Daily commit and contributor activity timeline preview"
                  width={800}
                  height={600}
                  className="h-auto w-full"
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <h2 className="text-lg font-semibold tracking-[-0.015em] text-foreground">
                  Verified daily activity in UTC
                </h2>
                <p className="max-w-md text-sm leading-relaxed text-muted-foreground">
                  Daily commits and active authors paired with an audit table. Zero bars represent verified inactivity, never missing history.
                </p>
              </div>
            </article>
          </div>

          <div className="mx-auto max-w-6xl border-t border-border px-4 py-14 sm:px-6">
            <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
              <div className="flex flex-col gap-1">
                <h2 className="text-xl font-semibold tracking-[-0.02em] text-foreground">
                  Explore synchronized repositories
                </h2>
                <p className="text-sm text-muted-foreground">
                  Review existing Gold snapshots or start a fresh analysis.
                </p>
              </div>
              <Link
                href="/repos"
                className="inline-flex h-10 shrink-0 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:ring-2 focus-visible:ring-ring"
              >
                Open Repositories
                <ArrowRightIcon className="size-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
