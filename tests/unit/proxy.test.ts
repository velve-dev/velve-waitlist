import { tryToParsePath } from "next/dist/lib/try-to-parse-path";
import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { config } from "@/proxy";
import { testEnv } from "../support/services";

async function loadProxy(env: Record<string, string> = {}) {
  vi.resetModules();
  for (const [key, value] of Object.entries({ ...testEnv, ...env })) vi.stubEnv(key, value);
  return (await import("@/proxy")).proxy;
}

function requestFrom(network: string, path = "/stats/api/send", method = "POST") {
  return new NextRequest(`https://velve.test${path}`, {
    method,
    headers: { "x-real-ip": network, "content-type": "application/json" },
    ...(method === "POST" ? { body: "{}" } : {}),
  });
}

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("analytics relay limit", () => {
  it("answers 429 once one network sends more than 60 events a minute", async () => {
    const proxy = await loadProxy();
    for (let event = 0; event < 60; event += 1) {
      expect(proxy(requestFrom("198.51.100.60")).status).toBe(200);
    }
    const limited = proxy(requestFrom("198.51.100.60"));
    expect(limited.status).toBe(429);
    expect(limited.headers.get("retry-after")).toBe("60");
    expect(limited.headers.get("content-security-policy")).toContain("default-src 'none'");
    expect(limited.headers.get("x-content-type-options")).toBe("nosniff");
    expect(proxy(requestFrom("198.51.100.61")).status).toBe(200);
  });

  it("reads the limit and its window from the environment", async () => {
    const proxy = await loadProxy({
      ANALYTICS_LIMIT_PER_IP: "2",
      ANALYTICS_LIMIT_WINDOW_SECONDS: "30",
    });
    expect(proxy(requestFrom("198.51.100.62")).status).toBe(200);
    expect(proxy(requestFrom("198.51.100.62")).status).toBe(200);
    const limited = proxy(requestFrom("198.51.100.62"));
    expect(limited.status).toBe(429);
    expect(limited.headers.get("retry-after")).toBe("30");
  });

  it("counts the relay apart from pages, the script and the other limited routes", async () => {
    const proxy = await loadProxy({ ANALYTICS_LIMIT_PER_IP: "1", LINK_LIMIT_PER_IP: "1" });
    expect(proxy(requestFrom("198.51.100.63")).status).toBe(200);
    expect(proxy(requestFrom("198.51.100.63")).status).toBe(429);
    for (const path of ["/", "/stats/script.js", "/api/subscribe", "/confirm/broken"]) {
      const method = path === "/api/subscribe" ? "POST" : "GET";
      expect(proxy(requestFrom("198.51.100.63", path, method)).status, path).toBe(200);
    }
  });
});

describe("link limit", () => {
  it("counts confirmation POSTs together with the confirmation pages", async () => {
    const proxy = await loadProxy({ LINK_LIMIT_PER_IP: "2" });
    const write = vi.spyOn(process.stdout, "write").mockImplementation(() => true);
    try {
      expect(proxy(requestFrom("198.51.100.80", "/confirm/abc", "GET")).status).toBe(200);
      expect(proxy(requestFrom("198.51.100.80", "/api/confirm")).status).toBe(200);
      const limited = proxy(requestFrom("198.51.100.80", "/api/confirm"));
      expect(limited.status).toBe(429);
      expect(limited.headers.get("retry-after")).toBe("600");
    } finally {
      write.mockRestore();
    }
  });
});

describe("server action probes", () => {
  const probePaths = ["/", "/privacy", "/api/subscribe", "/confirm/broken", "/stats/api/send"];

  function probe(path: string, method = "POST") {
    return new NextRequest(`https://velve.test${path}`, {
      method,
      headers: { "x-real-ip": "198.51.100.70", "next-action": "y" },
      ...(method === "POST" ? { body: "[]" } : {}),
    });
  }

  it("answers an empty 404 with the resource policy on every path", async () => {
    const proxy = await loadProxy();
    for (const path of probePaths) {
      const response = proxy(probe(path));
      expect(response.status, path).toBe(404);
      expect(await response.text(), path).toBe("");
      expect(response.headers.get("cache-control"), path).toBe("no-store");
      expect(response.headers.get("content-security-policy"), path).toContain("default-src 'none'");
      expect(response.headers.get("x-content-type-options"), path).toBe("nosniff");
      expect(response.headers.get("x-middleware-next"), path).toBeNull();
    }
    expect(proxy(probe("/", "GET")).status).toBe(404);
  });

  it("logs one event without path, address or header value", async () => {
    const proxy = await loadProxy();
    const write = vi.spyOn(process.stdout, "write").mockImplementation(() => true);
    try {
      proxy(probe("/confirm/secret-token-value"));
      const lines = write.mock.calls.map(([line]) => String(line));
      expect(lines).toHaveLength(1);
      const entry = JSON.parse(lines[0] ?? "") as Record<string, unknown>;
      expect(Object.keys(entry).sort()).toEqual(["event", "time"]);
      expect(entry.event).toBe("server_action_probe");
      expect(lines[0]).not.toMatch(/198\.51|secret-token|confirm/);
    } finally {
      write.mockRestore();
    }
  });

  it("does not count probes against the link limit", async () => {
    const proxy = await loadProxy({ LINK_LIMIT_PER_IP: "1" });
    const write = vi.spyOn(process.stdout, "write").mockImplementation(() => true);
    try {
      for (let attempt = 0; attempt < 3; attempt += 1) {
        expect(proxy(probe("/confirm/broken")).status).toBe(404);
      }
    } finally {
      write.mockRestore();
    }
    expect(proxy(requestFrom("198.51.100.70", "/confirm/broken", "GET")).status).toBe(200);
  });

  it("leaves requests without the header alone", async () => {
    const proxy = await loadProxy();
    expect(proxy(requestFrom("198.51.100.71", "/", "GET")).status).toBe(200);
  });
});

describe("proxy matcher", () => {
  const matchers = config.matcher.map((matcher) => ({
    ...tryToParsePath(matcher.source),
    headers: "has" in matcher ? matcher.has.map(({ key }) => key) : [],
  }));
  const runsProxy = (path: string, headers: string[] = []) =>
    matchers.some(
      ({ regexStr, headers: required }) =>
        new RegExp(regexStr ?? "^$").test(path) && required.every((key) => headers.includes(key)),
    );

  it("compiles with the path-to-regexp of the installed Next.js", () => {
    for (const { route, error, regexStr } of matchers) {
      expect(error, route).toBeUndefined();
      expect(regexStr, route).toMatch(/^\^/);
    }
  });

  it("skips exactly the static assets that next.config.ts secures", () => {
    for (const path of [
      "/_next/static/chunks/main.js",
      "/_next/static/missing.js",
      "/_next/image",
      "/email/logo-mark.png",
      "/icon.svg",
      "/apple-icon.png",
      "/opengraph-image.png",
    ]) {
      expect(runsProxy(path), path).toBe(false);
    }
  });

  it("runs on every other path, including look-alikes of the assets", () => {
    for (const path of [
      "/",
      "/imprint",
      "/api/subscribe",
      "/stats/api/send",
      "/icon.svgx",
      "/icon.svg.html",
      "/iconXsvg",
      "/apple-icon.pngfoo",
      "/apple-iconXpng",
      "/opengraph-image.png/x",
      "/_next/staticfoo",
      "/_next/imagex",
      "/emailx",
      "/email.html",
    ]) {
      expect(runsProxy(path), path).toBe(true);
    }
  });

  it("runs on every path, assets included, when a request carries next-action", () => {
    for (const path of [
      "/",
      "/_next/static/chunks/main.js",
      "/_next/image",
      "/email/missing",
      "/icon.svg",
      "/apple-icon.png",
      "/opengraph-image.png",
    ]) {
      expect(runsProxy(path, ["next-action"]), path).toBe(true);
    }
  });
});
