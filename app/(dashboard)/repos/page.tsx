import { AddRepoForm } from "@/modules/repo/components/add-repo-form";

export default function ReposPage() {
  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-xl font-semibold">Repositories</h1>
      <AddRepoForm />
    </div>
  );
}
