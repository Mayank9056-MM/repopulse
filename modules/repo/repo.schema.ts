import { z } from "zod";
import { MAX_REPO_INPUT_LENGTH, parseRepoInput } from "./repo.validation";

/**
 * One schema for the browser form (zodResolver) and the server action.
 * The rule messages come from repo.validation.ts, so they cannot drift apart.
 */
export const addRepoInputSchema = z.object({
  input: z
    .string()
    .trim()
    .min(1, "Enter a GitHub repository URL or owner/name.")
    .max(MAX_REPO_INPUT_LENGTH, "That input is too long.")
    .superRefine((value, ctx) => {
      const result = parseRepoInput(value);
      if (!result.ok) ctx.addIssue({ code: "custom", message: result.message });
    }),
});

export type AddRepoInput = z.infer<typeof addRepoInputSchema>;

/** What the browser receives after a sync starts. */
export type AddRepoResult = {
  /** Canonical "owner/name". Navigate to /repos/<repo>. */
  repo: string;
  /** Poll this for pipeline progress. */
  runId: string;
};