import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { changedFiles, classifyChanges } from "./ci-changes.mjs";

const everything = { code: true, docker: true, scripts: true };
const nothing = { code: false, docker: false, scripts: false };

test("classifies paths by the checks they can affect", () => {
  assert.deepEqual(classifyChanges(["docs/design.md", "README.md"]), nothing);
  assert.deepEqual(classifyChanges(["scripts/backup-db.sh"]), { ...nothing, scripts: true });
  assert.deepEqual(classifyChanges(["docker-compose.prod.yml"]), { ...nothing, docker: true });
  for (const file of ["apps/web/src/a.tsx", "packages/db/src/a.ts", "pnpm-lock.yaml"]) {
    assert.deepEqual(classifyChanges([file]), { ...everything, scripts: false }, file);
  }
  assert.deepEqual(classifyChanges([".github/workflows/ci.yml"]), everything);
});

test("runs everything when the changes are unknown", () => {
  assert.deepEqual(classifyChanges(null), everything);
  assert.deepEqual(classifyChanges([]), everything);
  assert.equal(changedFiles({ event: "push" }), null);
});

test("lists what a pull request merge changes, moves and accents included", (t) => {
  const cwd = mkdtempSync(join(tmpdir(), "ci-changes-"));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const git = (...args) =>
    execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", ...args], { cwd });
  const commit = (message) => {
    git("add", "-A");
    git("commit", "-qm", message);
  };

  git("init", "-qb", "master");
  for (const dir of ["apps", "docs"]) mkdirSync(join(cwd, dir));
  writeFileSync(join(cwd, "apps/moved.ts"), "export const moved = 'same content on both sides';\n");
  writeFileSync(join(cwd, "docs/base.md"), "base\n"); // git drops empty directories
  commit("base");
  assert.equal(changedFiles({ event: "pull_request", cwd }), null, "not a merge commit");

  git("checkout", "-qb", "feature");
  renameSync(join(cwd, "apps/moved.ts"), join(cwd, "docs/moved.ts"));
  writeFileSync(join(cwd, "docs/équipe.md"), "é\n");
  commit("feature");
  git("checkout", "-q", "master");
  writeFileSync(join(cwd, "docs/unrelated.md"), "already on master\n");
  commit("master moved on");
  git("merge", "-q", "--no-ff", "-m", "merge", "feature");

  assert.deepEqual(changedFiles({ event: "pull_request", cwd }).sort(), [
    "apps/moved.ts",
    "docs/moved.ts",
    "docs/équipe.md",
  ]);
});
