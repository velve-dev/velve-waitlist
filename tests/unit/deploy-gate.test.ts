// Deploy runs only after a green CI push on main.
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const workflow = readFileSync(
  path.resolve(import.meta.dirname, "../../.github/workflows/deploy.yml"),
  "utf8",
);

const triggers = workflow.slice(workflow.indexOf("\non:\n"), workflow.indexOf("\npermissions:\n"));

describe("deploy gate", () => {
  it("starts only when CI completes on main", () => {
    expect(triggers).toBe(
      "\non:\n  workflow_run:\n    workflows: [CI]\n    types: [completed]\n    branches: [main]\n",
    );
  });

  it("deploys only a successful CI run from a push", () => {
    expect(workflow).toContain(
      "\n  deploy:\n    if: github.event.workflow_run.conclusion == 'success' && github.event.workflow_run.event == 'push'\n",
    );
  });

  it("has no other job that could deploy", () => {
    const jobsSection = workflow.slice(workflow.indexOf("\njobs:\n"));
    const jobNames = [...jobsSection.matchAll(/^ {2}([\w-]+):$/gm)].map((match) => match[1]);
    expect(jobNames).toEqual(["deploy"]);
  });
});
