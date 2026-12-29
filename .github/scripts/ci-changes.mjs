import { execFileSync } from "node:child_process";
import { appendFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const EVERYTHING = { code: true, docker: true, scripts: true };

const SCRIPT_PATTERNS = [/^scripts\//, /^\.github\//];
const CODE_PATTERNS = [
  /^(apps|packages)\//,
  /^package\.json$/,
  /^pnpm-(lock\.yaml|workspace\.yaml)$/,
  /^vite\.config\./,
  /^tsconfig\.json$/,
  /^\.github\//,
];
const DOCKER_PATTERNS = [/^\.dockerignore$/, /^docker-compose.*\.yml$/];

export function classifyChanges(files) {
  if (!files || files.length === 0) return EVERYTHING;

  const matches = (patterns) => files.some((file) => patterns.some((p) => p.test(file)));
  const code = matches(CODE_PATTERNS);
  return { code, docker: code || matches(DOCKER_PATTERNS), scripts: matches(SCRIPT_PATTERNS) };
}

/**
 * GitHub checks a pull request out as its merge into the base branch, so the diff against the
 * first parent is exactly what merging would change, and two commits of history are enough.
 * Returns null (run everything) for any other event or checkout.
 */
export function changedFiles({ event = process.env.GITHUB_EVENT_NAME, cwd } = {}) {
  if (event !== "pull_request") return null;
  const git = (...args) =>
    execFileSync("git", args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
  try {
    git("rev-parse", "--verify", "HEAD^2");
    // --no-renames: a file moved out of apps/ must still count as a change to apps/.
    // -z: paths come out unquoted, accents included.
    return git("diff", "--name-only", "--no-renames", "-z", "HEAD^1", "HEAD")
      .split("\0")
      .filter(Boolean);
  } catch {
    return null;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const files = changedFiles();
  const result = classifyChanges(files);
  console.log(files ? `${files.length} changed file(s):` : "Running everything:", result);
  if (process.env.GITHUB_OUTPUT) {
    const lines = Object.entries(result).map(([key, value]) => `${key}=${value}\n`);
    appendFileSync(process.env.GITHUB_OUTPUT, lines.join(""));
  }
}
