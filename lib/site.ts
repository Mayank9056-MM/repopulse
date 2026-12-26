/**
 * Resolve the canonical site origin from deployment configuration.
 * Never hardcodes an invented production domain.
 */
export function getSiteUrl(): URL | undefined {
  const explicit = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (explicit) {
    try {
      return new URL(explicit);
    } catch {
      return undefined;
    }
  }
  const prodHost = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  if (prodHost) return new URL(`https://${prodHost}`);
  const previewHost = process.env.VERCEL_URL?.trim();
  if (previewHost) return new URL(`https://${previewHost}`);
  return undefined;
}

export const SITE_NAME = "RepoPulse";
export const SITE_TAGLINE = "Is this repository still alive?";
export const SITE_DESCRIPTION =
  "GitHub repository health and commit activity analytics built on a transparent Databricks Bronze-Silver-Gold pipeline. Real observation windows, never missing data turned into zero.";

export const EXAMPLE_REPOS = [
  "vercel/next.js",
  "facebook/react",
  "tailwindlabs/tailwindcss",
] as const;
