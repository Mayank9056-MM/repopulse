import Link from "next/link";

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <header className="border-b">
        <nav className="mx-auto flex max-w-4xl gap-4 p-4 text-sm">
          <Link href="/" className="font-semibold">RepoPulse</Link>
          <Link href="/repos" className="text-muted-foreground">Repositories</Link>
        </nav>
      </header>
      <main className="mx-auto w-full max-w-4xl p-4">{children}</main>
    </>
  );
}
