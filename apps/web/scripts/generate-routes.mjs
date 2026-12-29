// Writes src/routeTree.gen.ts (git-ignored, required by `tsc`) without a full build:
// the TanStack Start plugin generates it as soon as the Vite config is resolved.
import { fileURLToPath } from "node:url";
import { resolveConfig } from "vite";

const root = fileURLToPath(new URL("..", import.meta.url));
await resolveConfig({ root, logLevel: "warn" }, "build");
