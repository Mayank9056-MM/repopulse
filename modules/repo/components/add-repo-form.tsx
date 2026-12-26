"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useId, useRef, useTransition, type FormEvent } from "react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { addRepoAction } from "../repo.actions";
import { addRepoInputSchema, type AddRepoInput } from "../repo.schema";

function newRequestId(): string | undefined {
  return typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
    ? crypto.randomUUID()
    : undefined;
}

export function AddRepoForm({ defaultValue = "" }: { defaultValue?: string }) {
  const id = useId();
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const inFlightRef = useRef(false);
  const attemptRef = useRef<{ input: string; requestId: string | undefined } | null>(null);
  const { register, handleSubmit, setError, formState: { errors } } = useForm<AddRepoInput>({
    resolver: zodResolver(addRepoInputSchema),
    defaultValues: { input: defaultValue },
  });

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    void handleSubmit((values) => {
      if (inFlightRef.current) return;
      inFlightRef.current = true;
      // Reuse requestId only when retrying an uncertain network failure for the exact same input.
      if (!attemptRef.current || attemptRef.current.input !== values.input) {
        attemptRef.current = { input: values.input, requestId: newRequestId() };
      }
      const requestId = attemptRef.current.requestId;

      startTransition(async () => {
        try {
          const result = await addRepoAction({
            ...values,
            ...(requestId ? { requestId } : {}),
          });
          if (!result.ok) {
            attemptRef.current = null;
            setError("input", { message: result.error.fieldErrors?.input?.[0] ?? result.error.message });
            return;
          }
          attemptRef.current = null;
          router.push(`/repos/${result.data.repo}?run=${result.data.runId}`);
        } catch {
          setError("input", { message: "Could not reach the server. Try again." });
        } finally {
          inFlightRef.current = false;
        }
      });
    })(event);
  };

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
