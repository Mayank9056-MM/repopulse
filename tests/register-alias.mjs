import { registerHooks } from "node:module";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = path.resolve(import.meta.dirname, "..");

function tryResolve(base, context, nextResolve) {
  for (const candidate of [base, `${base}.ts`, `${base}.tsx`, path.join(base, "index.ts")]) {
    try {
      return nextResolve(pathToFileURL(candidate).href, context);
    } catch {
      // try next extension
    }
  }
  return null;
}

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith("@/")) {
      const hit = tryResolve(path.join(ROOT, specifier.slice(2)), context, nextResolve);
      if (hit) return hit;
    } else if (
      (specifier.startsWith("./") || specifier.startsWith("../")) &&
      context.parentURL?.startsWith("file://")
    ) {
      const hit = tryResolve(path.resolve(path.dirname(fileURLToPath(context.parentURL)), specifier), context, nextResolve);
      if (hit) return hit;
    }
    return nextResolve(specifier, context);
  },
});
