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

  it("never runs two deploys at once and never cancels a running one", () => {
    expect(workflow).toContain("\nconcurrency:\n  group: deploy\n  cancel-in-progress: false\n");
  });

  it("checks the public health route after updating the container", () => {
    const update = workflow.indexOf("- name: Update the Scaleway container");
    const smoke = workflow.indexOf("- name: Check the live health route");
    expect(update).toBeGreaterThan(0);
    expect(smoke).toBeGreaterThan(update);
    const step = workflow.slice(smoke);
    expect(step).toContain("for attempt in 1 2 3 4 5 6; do");
    expect(step).toContain('"$SITE_URL/api/health"');
    expect(step).toContain("--location");
    expect(step).toContain('if [ "$status" = "200" ]; then');
    expect(step).not.toContain("--fail");
    expect(workflow).toMatch(/^ {2}SITE_URL: https:\/\/velve\.dev$/m);
  });
});
