import { execFileSync } from "node:child_process";
import { appendFileSync } from "node:fs";

const ALL_TRUE = { code: true, docker: true, scripts: true };

const SCRIPT_PATTERNS = [/^scripts\//, /^\.github\//];
const CODE_PATTERNS = [
  /^(apps|packages)\//,
  /^package\.json$/,
  /^pnpm-(lock\.yaml|workspace\.yaml)$/,
  /^vite\.config\./,
  /^tsconfig\.json$/,
  /^\.github\//,
];
const DOCKER_PATTERNS = [/^\.dockerignore$/, /^docker-compose.*\.yml$/, /^apps\/web\/Dockerfile$/];

export function classifyChanges(files) {
  if (!files || files.length === 0) return ALL_TRUE;

  const scripts = files.some((file) => SCRIPT_PATTERNS.some((pattern) => pattern.test(file)));
  const code = files.some((file) => CODE_PATTERNS.some((pattern) => pattern.test(file)));
  const docker =
    code || files.some((file) => DOCKER_PATTERNS.some((pattern) => pattern.test(file)));

  return { code, docker, scripts };
}

function resolveChangedFiles() {
  const event = process.env.GITHUB_EVENT_NAME;
  if (event !== "pull_request") return null;

  const base = process.env.PR_BASE_SHA;
  const head = process.env.PR_HEAD_SHA || "HEAD";
  if (!base) return null;

  try {
    const out = execFileSync("git", ["diff", "--name-only", `${base}...${head}`], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    });
    return out
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean);
  } catch {
    try {
      const out = execFileSync("git", ["diff", "--name-only", base, head], {
        encoding: "utf8",
        stdio: ["ignore", "pipe", "pipe"],
      });
      return out
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean);
    } catch {
      return null;
    }
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const files = resolveChangedFiles();
  const result = files === null ? ALL_TRUE : classifyChanges(files);
  const outputPath = process.env.GITHUB_OUTPUT;
  const lines = Object.entries(result).map(([key, value]) => `${key}=${value}`);
  console.log(
    files === null
      ? `Running all jobs (event=${process.env.GITHUB_EVENT_NAME ?? "local"})`
      : `Changed files (${files.length}): ${JSON.stringify(result)}`,
  );
  if (outputPath) {
    appendFileSync(outputPath, `${lines.join("\n")}\n`);
  }
}
