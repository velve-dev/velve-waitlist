// ci-passed waits for every CI job and requires success.
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const workflow = readFileSync(
  path.resolve(import.meta.dirname, "../../.github/workflows/ci.yml"),
  "utf8",
);

function jobBlocks(text: string): Map<string, string> {
  const jobsSection = text.slice(text.indexOf("\njobs:\n"));
  const blocks = new Map<string, string>();
  for (const match of jobsSection.matchAll(/^ {2}([\w-]+):\n((?: {4}.*\n|\s*\n)*)/gm)) {
    const [, name, body] = match;
    if (name !== undefined && body !== undefined) blocks.set(name, body);
  }
  return blocks;
}

function neededJobs(body: string): string[] {
  const inline = /^ {4}needs: \[(.*)\]$/m.exec(body)?.[1] ?? "";
  return inline
    .split(",")
    .map((name) => name.trim())
    .filter((name) => name !== "");
}

const jobs = jobBlocks(workflow);
const gate = jobs.get("ci-passed") ?? "";

describe("ci-passed", () => {
  it("exists next to the other CI jobs", () => {
    expect([...jobs.keys()]).toEqual(
      expect.arrayContaining(["verify", "image", "audit", "ci-passed"]),
    );
  });

  it("needs every other CI job", () => {
    const others = [...jobs.keys()].filter((name) => name !== "ci-passed");
    expect(neededJobs(gate).sort()).toEqual(others.sort());
  });

  it("runs even when a needed job failed or was cancelled", () => {
    expect(gate).toMatch(/^ {4}if: always\(\)$/m);
  });

  it("fails unless every needed job succeeded", () => {
    expect(gate).toContain("${{ join(needs.*.result, ' ') }}");
    expect(gate).toContain('if [ "$result" != "success" ]; then exit 1; fi');
  });

  it("runs pnpm verify, the image check and the production dependency audit", () => {
    expect(jobs.get("verify")).toContain("- run: pnpm verify");
    expect(jobs.get("image")).toContain("- run: sh scripts/docker-check.sh");
    expect(jobs.get("audit")).toContain("pnpm audit --prod --audit-level=high");
  });

  it("runs on every pull request and on pushes to main", () => {
    expect(workflow).toMatch(/^on:\n {2}push:\n {4}branches: \[main\]\n {2}pull_request:\n/m);
  });
});
