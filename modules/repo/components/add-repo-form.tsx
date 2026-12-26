"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowRightIcon, SearchIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useId, useRef, useTransition, type FormEvent } from "react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/utils";
import { addRepoAction } from "../repo.actions";
import { addRepoInputSchema, type AddRepoInput } from "../repo.schema";

function newRequestId(): string | undefined {
  return typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
    ? crypto.randomUUID()
    : undefined;
}

export function AddRepoForm({
  defaultValue = "",
  examples,
  submitLabel = "Analyze repository",
  compact = false,
  hideLabel = false,
  className,
}: {
  defaultValue?: string;
  examples?: readonly string[];
  submitLabel?: string;
  compact?: boolean;
  hideLabel?: boolean;
  className?: string;
}) {
  const id = useId();
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const inFlightRef = useRef(false);
  const attemptRef = useRef<{ input: string; requestId: string | undefined } | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    setValue,
    formState: { errors },
  } = useForm<AddRepoInput>({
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
            setError("input", {
              message: result.error.fieldErrors?.input?.[0] ?? result.error.message,
            });
            return;
          }
          attemptRef.current = null;
          router.push(`/repos/${result.data.repo}?run=${result.data.runId}`);
        } catch {
          setError("input", { message: "Could not reach the server. Please try again." });
        } finally {
          inFlightRef.current = false;
        }
      });
    })(event);
  };

  return (
    <form onSubmit={onSubmit} noValidate className={cn("w-full text-left", className)}>
      <Field data-invalid={Boolean(errors.input)} className="gap-2.5">
        <FieldLabel
          htmlFor={id}
          className={cn(
            hideLabel ? "sr-only" : "text-[13px] font-medium text-muted-foreground",
          )}
        >
          GitHub repository URL or owner/name
        </FieldLabel>

        {/* Single unified command-bar surface (no double-nested border) */}
        <div
          className={cn(
            "flex flex-col gap-1.5 rounded-xl border border-border-strong/50 bg-card p-1.5 transition-colors focus-within:border-emerald-accent/70 sm:flex-row sm:items-center",
            errors.input && "border-destructive/70",
          )}
        >
          <div className="relative flex-1">
            <SearchIcon
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              id={id}
              className={cn(
                "border-0 bg-transparent pr-3 pl-9 font-mono text-sm text-foreground shadow-none placeholder:font-sans placeholder:text-muted-foreground focus-visible:ring-0 dark:bg-transparent md:text-sm",
                compact ? "h-9" : "h-10",
              )}
              placeholder="github.com/vercel/next.js or owner/name"
              autoComplete="off"
              spellCheck={false}
              aria-invalid={Boolean(errors.input)}
              {...register("input")}
            />
          </div>
          <Button
            type="submit"
            disabled={isPending}
            className={cn(
              "shrink-0 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90",
              compact ? "h-9" : "h-10",
            )}
          >
            {isPending ? <Spinner /> : null}
            {submitLabel}
            {!isPending && <ArrowRightIcon className="size-4" aria-hidden="true" />}
          </Button>
        </div>

        <FieldError errors={[errors.input]} />

        {examples && examples.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
            <span className="mr-0.5">Examples:</span>
            {examples.map((repo) => (
              <button
                key={repo}
                type="button"
                onClick={() => {
                  attemptRef.current = null;
                  setValue("input", repo, { shouldValidate: true, shouldDirty: true });
                }}
                className="rounded-md px-2 py-1 font-mono text-xs text-muted-foreground underline decoration-border-strong/70 underline-offset-4 transition-colors hover:bg-elevated hover:text-emerald-accent hover:decoration-emerald-accent/60 focus-visible:ring-2 focus-visible:ring-ring"
              >
                {repo}
              </button>
            ))}
          </div>
        )}
      </Field>
    </form>
  );
}
