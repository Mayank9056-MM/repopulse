"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useId, useTransition } from "react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { addRepoAction } from "../repo.actions";
import { addRepoInputSchema, type AddRepoInput } from "../repo.schema";

export function AddRepoForm({ defaultValue = "" }: { defaultValue?: string }) {
  const id = useId();
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const { register, handleSubmit, setError, formState: { errors } } = useForm<AddRepoInput>({
    resolver: zodResolver(addRepoInputSchema),
    defaultValues: { input: defaultValue },
  });

  const onSubmit = handleSubmit((values) => {
    startTransition(async () => {
      try {
        const result = await addRepoAction(values);
        if (!result.ok) {
          setError("input", { message: result.error.fieldErrors?.input?.[0] ?? result.error.message });
          return;
        }
        router.push(`/repos/${result.data.repo}?run=${result.data.runId}`);
      } catch {
        setError("input", { message: "Could not reach the server. Try again." });
      }
    });
  });

  return (
    <form onSubmit={onSubmit} noValidate className="w-full text-left">
      <Field data-invalid={Boolean(errors.input)}>
        <FieldLabel htmlFor={id}>GitHub repository URL or owner/name</FieldLabel>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Input id={id} className="h-10 text-sm md:text-sm" placeholder="vercel/next.js" autoComplete="off"
            spellCheck={false} aria-invalid={Boolean(errors.input)} {...register("input")} />
          <Button type="submit" className="h-10 px-4" disabled={isPending}>
            {isPending && <Spinner />}
            Sync repository
          </Button>
        </div>
        <FieldError errors={[errors.input]} />
      </Field>
    </form>
  );
}
