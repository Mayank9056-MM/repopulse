import { AddRepoForm } from "@/modules/repo/components/add-repo-form";

const STEPS = [
  ["Collect", "The last 90 days of commits from a public repository."],
  ["Clean", "Duplicates removed and timestamps normalised to UTC."],
  ["Measure", "Daily activity, with unobserved days left blank instead of counted as zero."],
];

export default function HomePage() {
  return (
    <main className="flex flex-1 flex-col">
      <section className="bg-primary px-4 pt-20 pb-16 text-primary-foreground">
        <div className="mx-auto flex max-w-4xl flex-col gap-8">
          <p className="text-lg font-semibold">RepoPulse</p>
          <h1 className="max-w-3xl text-5xl leading-none font-bold tracking-tight text-balance sm:text-7xl">
            Is this repository still alive?
          </h1>
          <p className="max-w-xl text-lg">Check its real commit activity before you depend on it or contribute to it.</p>
          <div className="max-w-2xl rounded-xl bg-card p-4 text-card-foreground">
            <AddRepoForm />
          </div>
        </div>
      </section>
      <ol className="mx-auto grid w-full max-w-4xl gap-8 px-4 py-12 sm:grid-cols-3">
        {STEPS.map(([title, text]) => (
          <li key={title} className="border-t-2 border-primary pt-3">
            <h2 className="font-semibold">{title}</h2>
            <p className="mt-1 text-sm text-muted-foreground">{text}</p>
          </li>
        ))}
      </ol>
    </main>
  );
}
