import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// GitHub rejects a pull request body over 65,536 characters with
// "Body is too long (maximum is 65536 characters)". The December 2026 monthly
// refresh hit that: a source failed AND verification failed, the body came out
// well over the limit, `gh pr create` exited 1, and the run that existed to
// raise a "[NEEDS ATTENTION]" review PR raised nothing at all.
const GITHUB_PR_BODY_LIMIT = 65536;

const TRUNCATION_NOTE = "truncated to fit GitHub's pull request body limit";

/** The real `run:` block of the workflow's "Open the review PR" step. */
function openReviewPrScript(): string {
  const workflow = readFileSync(".github/workflows/data-refresh.yml", "utf8");
  const step = workflow.split("- name: Open the review PR")[1]?.split(/\n {6}- name:/)[0];
  const block = step?.split("run: |\n")[1];
  if (!block) throw new Error("Could not find the 'Open the review PR' run block");
  return block
    .split("\n")
    .map((line) => line.replace(/^ {10}/, ""))
    .join("\n");
}

type Fixture = {
  verifyLog: string;
  refreshLog: string;
  delta: string;
  verifyFailed: boolean;
  refreshFailed: boolean;
};

/** Execute the step with only `git` and `gh` stubbed; return what gh was handed. */
function runStep(fixture: Fixture): { status: number | null; stderr: string; body: string | null } {
  const temp = mkdtempSync(join(tmpdir(), "refresh-pr-body-"));
  try {
    const submitted = join(temp, "submitted-body.md");
    writeFileSync(join(temp, "git"), "#!/usr/bin/env bash\nexit 0\n", { mode: 0o755 });
    writeFileSync(
      join(temp, "gh"),
      [
        "#!/usr/bin/env bash",
        'if [ "$1 $2" = "pr list" ]; then exit 0; fi',
        'while [ $# -gt 0 ]; do',
        '  if [ "$1" = "--body-file" ]; then cp "$2" "$SUBMITTED"; fi',
        "  shift",
        "done",
        "exit 0",
        "",
      ].join("\n"),
      { mode: 0o755 },
    );
    writeFileSync(join(temp, "verify.log"), fixture.verifyLog);
    writeFileSync(join(temp, "refresh.log"), fixture.refreshLog);
    writeFileSync(join(temp, "delta.md"), fixture.delta);

    const result = spawnSync("bash", ["-c", openReviewPrScript()], {
      encoding: "utf8",
      env: {
        ...process.env,
        PATH: `${temp}:${process.env.PATH}`,
        RUNNER_TEMP: temp,
        SUBMITTED: submitted,
        GH_TOKEN: "stub",
        REFRESH_FAILED: String(fixture.refreshFailed),
        VERIFY_FAILED: String(fixture.verifyFailed),
        BASE_BRANCH: "main",
        GITHUB_SERVER_URL: "https://github.com",
        GITHUB_REPOSITORY: "example/repo",
        GITHUB_RUN_ID: "123",
      },
    });
    return {
      status: result.status,
      stderr: result.stderr,
      body: existsSync(submitted) ? readFileSync(submitted, "utf8") : null,
    };
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
}

const lines = (count: number, make: (i: number) => string) =>
  Array.from({ length: count }, (_, i) => make(i)).join("\n") + "\n";

const DELTA =
  "| Source | File | Status | Rows (old → new) | Dollars (old → new) |\n" +
  "| --- | --- | --- | --- | --- |\n" +
  "| TIF projects | `tif_projects.csv` | FAILED | 6,008 → 6,525 | $1.00 → $2.00 |\n" +
  "\nDELTA-SENTINEL\n";

// Every line matches the failure-excerpt grep, so its output is far larger than
// the excerpt budget — the shape of a real run where many tests fail.
const bigVerifyLog = lines(4000, (i) => ` FAIL  lib/__tests__/case-${i}.test.ts > ✖ AssertionError: expected ${i} to be ${i + 1}`);
const bigRefreshLog = lines(3000, (i) => `▶ source ${i}: 6,008 → 6,525 rows — fetched page ${i}`) + "REFRESH-LOG-END\n";

function expectBalanced(body: string) {
  const fences = body.split("\n").filter((line) => line.startsWith("```")).length;
  expect(fences % 2, "code fences are balanced").toBe(0);
  const opened = body.split("<details>").length - 1;
  const closed = body.split("</details>").length - 1;
  expect(closed, "<details> blocks are closed").toBe(opened);
}

describe("monthly refresh review PR body stays under GitHub's limit", () => {
  it("opens the PR when a source failed AND verification failed with large logs (December 2026)", () => {
    const { status, stderr, body } = runStep({
      verifyLog: bigVerifyLog,
      refreshLog: bigRefreshLog,
      delta: DELTA,
      verifyFailed: true,
      refreshFailed: true,
    });

    expect(status, stderr).toBe(0);
    expect(body, "gh pr create was handed a body").not.toBeNull();
    expect(Buffer.byteLength(body!, "utf8")).toBeLessThanOrEqual(GITHUB_PR_BODY_LIMIT);

    // The parts a reviewer needs survive: the alert, both excerpts, the delta
    // table, and the review guidance. Sections are budgeted, not chopped.
    expect(body).toContain("Needs attention");
    expect(body).toContain("Failure excerpt");
    expect(body).toContain("case-0.test.ts");
    expect(body).toContain("## Per-source delta");
    expect(body).toContain("DELTA-SENTINEL");
    expect(body).toContain("## Reviewing this");
    expect(body).toContain("Full refresh log");
    expect(body).toContain("REFRESH-LOG-END");
    expect(body).not.toContain(TRUNCATION_NOTE);
    expectBalanced(body!);
  });

  it("does not repeat the verification log when the failure excerpt overflows its budget", () => {
    // The old pipeline was `grep … | head -c N || tail -c N verify.log`. When
    // grep's output exceeded N, head closed the pipe, grep died on the broken
    // pipe, pipefail turned that into a failure, and the fallback appended the
    // log tail on top of the excerpt.
    const verifyLog = bigVerifyLog + "VERIFY-LOG-TAIL-SENTINEL (matches nothing the excerpt looks for)\n";
    const { body } = runStep({
      verifyLog,
      refreshLog: "short refresh log\n",
      delta: DELTA,
      verifyFailed: true,
      refreshFailed: false,
    });
    expect(body).not.toBeNull();
    expect(body).toContain("case-0.test.ts");
    expect(body).not.toContain("VERIFY-LOG-TAIL-SENTINEL");
  });

  it("falls back to the verification log tail when the excerpt pattern matches nothing", () => {
    const { status, stderr, body } = runStep({
      verifyLog: "nothing recognisable went wrong\nVERIFY-LOG-TAIL-SENTINEL\n",
      refreshLog: "short refresh log\n",
      delta: DELTA,
      verifyFailed: true,
      refreshFailed: false,
    });
    expect(status, stderr).toBe(0);
    expect(body).toContain("VERIFY-LOG-TAIL-SENTINEL");
  });

  it("leaves a normal-sized body untouched", () => {
    const { status, stderr, body } = runStep({
      verifyLog: "all green\n",
      refreshLog: "▶ NOF Small: unchanged\nREFRESH-LOG-END\n",
      delta: DELTA,
      verifyFailed: false,
      refreshFailed: false,
    });
    expect(status, stderr).toBe(0);
    expect(body).toContain("DELTA-SENTINEL");
    expect(body).toContain("REFRESH-LOG-END");
    expect(body).not.toContain("Needs attention");
    expect(body).not.toContain(TRUNCATION_NOTE);
    expectBalanced(body!);
  });

  it("still opens the PR, visibly truncated, when an unbudgeted section is enormous", () => {
    // The per-source delta table is written by the refresh script and has no
    // budget of its own. The last-resort cap must hold whatever it contains.
    const hugeDelta = DELTA + lines(1500, (i) => `- **Source ${i}** FAILED: identity rda-iga:${i} disappeared — human review required`);
    const { status, stderr, body } = runStep({
      verifyLog: bigVerifyLog,
      refreshLog: bigRefreshLog,
      delta: hugeDelta,
      verifyFailed: true,
      refreshFailed: true,
    });
    expect(status, stderr).toBe(0);
    expect(body).not.toBeNull();
    expect(Buffer.byteLength(body!, "utf8")).toBeLessThanOrEqual(GITHUB_PR_BODY_LIMIT);
    expect(body).toContain(TRUNCATION_NOTE);
    expect(body).toContain("https://github.com/example/repo/actions/runs/123");
    expect(body).toContain("DELTA-SENTINEL");
    expectBalanced(body!);
  });
});
