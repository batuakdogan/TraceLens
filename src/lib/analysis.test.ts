import { test, expect } from "vitest";
import { analyze, defaults, delta, divergence } from "./analysis";
import { parse, type Event } from "./schema";
import { examples } from "../data/examples";
import { report } from "./report";
const [base, guided, missing, slow, falseClaim] = examples;
const [read, , install, edit, fail, , , , , remove, , build] = base.events;
const complete = guided.events.at(-1)!;
const run = (...events: Event[]) => ({
  ...base,
  events: events.map((e, i) => ({ ...e, start: i, id: String(i) })),
});
const check = (...events: Event[]) => analyze(run(...events));
const cats = (...events: Event[]) =>
  check(...events).findings.map((f) => f.category);
const recovery = { ...fail, status: "success" as const, error: undefined };
const docs = guided.events[2];
test("normalize temporary locations", () =>
  expect(
    check(
      ...[1, 2, 3].map((i) => ({
        ...fail,
        error: {
          message:
            "12:12:1" + i + " /tmp/job" + i + "/index.ts:" + i + ":8 missing",
        },
      })),
    ).metrics.repeated,
  ).toBe(3));
test("distinct messages", () =>
  expect(
    check(fail, fail, { ...fail, error: { message: "disk full" } }).metrics
      .loops,
  ).toBe(0));
test("distinct targets", () =>
  expect(check(fail, fail, { ...fail, path: "other.ts" }).metrics.loops).toBe(
    0,
  ));
test("recovery resets", () =>
  expect(check(fail, fail, recovery, fail).metrics.loops).toBe(0));
test("threshold", () =>
  expect(analyze(run(fail, fail), { ...defaults, loop: 2 }).metrics.loops).toBe(
    1,
  ));
test("SDK export", () => expect(cats(fail)).toContain("Invalid API usage"));
test("foreign compiler error", () =>
  expect(cats({ ...fail, dependency: "other" })).toEqual([]));
test("lookup order", () => {
  expect(cats(docs, fail)).not.toContain("Documentation gap");
  expect(cats(fail, docs)).toContain("Documentation gap");
});
test("SDK source", () =>
  expect(cats({ ...read, dependency: base.sdk }, fail)).not.toContain(
    "Documentation gap",
  ));
test("abandonment", () =>
  expect(check(install, remove).retention).toBe("Removed"));
test("reinstall", () => expect(cats(install, remove, install)).toEqual([]));
test("missing", () =>
  expect(cats(edit, complete)).toContain("Missing verification"));
test("verified", () =>
  expect(check(edit, build, complete).outcome).toBe("Verified"));
test("later edit", () =>
  expect(check({ ...build, type: "test" }, edit, complete).outcome).toBe(
    "Unverified",
  ));
test("false claim", () =>
  expect(cats(fail, complete)).toContain("False completion"));
test("superseded failure", () =>
  expect(cats(fail, build, complete)).not.toContain("False completion"));
test("explicit failure", () =>
  expect(check({ ...complete, status: "failed" }).outcome).toBe("Failed"));
test("passing build failed task", () =>
  expect(analyze(base)).toMatchObject({
    retention: "Removed",
    verification: "Passed",
    outcome: "Failed",
  }));
test("reads", () =>
  expect(cats(read, read, read)).toEqual(["Redundant operations"]));
test("changed file", () =>
  expect(cats(read, read, { ...edit, path: read.path }, read)).toEqual([]));
test("aggregation", () =>
  expect(check(read, read).metrics).toMatchObject({
    input: 824,
    output: 152,
    tokens: 976,
  }));
test("partial", () =>
  expect(check(read, { ...read, tokens: undefined }).metrics).toMatchObject({
    tokens: null,
    cost: null,
    coverage: 1,
  }));
test("overlap", () => expect(check(read, read).metrics.duration).toBe(329));
test("cost", () => expect(check(read).metrics.cost).toBeCloseTo(0.002376, 8));
test("unique loop tokens", () =>
  expect(check(fail, fail, fail).metrics.repeatTokens).toBe(2724));
test("zero denominator", () =>
  expect(delta(0, 2)).toEqual({ absolute: 2, percent: null }));
test("same trace", () =>
  expect(divergence(analyze(base), analyze(base))).toBe(-1));
test("unknown", () =>
  expect(check(read).evaluations[0].result).toBe("Unknown"));
test("budget inclusive", () =>
  expect(
    analyze(run(read), { ...defaults, tokens: 488, steps: 1 })
      .evaluations.slice(-2)
      .map((e) => e.result),
  ).toEqual(["Pass", "Pass"]));
test("duplicate", () =>
  expect(() =>
    parse(JSON.stringify({ ...base, events: [read, read] })),
  ).toThrow(/Duplicate/));
test("malformed", () => expect(() => parse("{")).toThrow(/Malformed/));
test.each([-1, Infinity, NaN])("invalid number %s", (duration) =>
  expect(() => parse(JSON.stringify(run({ ...read, duration })))).toThrow(
    /duration/,
  ),
);
test("scenarios", () => {
  expect(examples.map((r) => analyze(r).outcome)).toEqual([
    "Failed",
    "Verified",
    "Unverified",
    "Verified",
    "Unverified",
  ]);
  expect(
    analyze(slow).findings.filter((f) => f.category === "Redundant operations"),
  ).toHaveLength(2);
  expect(analyze(missing).verification).toBe("Unknown");
  expect(analyze(falseClaim).verification).toBe("Failed");
});
test("reports", () => {
  expect(JSON.parse(report(base, defaults)).metrics.tokens).toBe(15348);
  expect(report(base, defaults, true)).toContain("SDK abandonment");
});
test("repeatable", () =>
  expect(analyze(base)).toEqual(analyze(structuredClone(base))));
test("unknown status cannot establish absence of loops", () =>
  expect(check({ ...read, status: "unknown" }).evaluations[1].result).toBe(
    "Unknown",
  ));
test("irrelevant checks do not supersede failures", () =>
  expect(cats(fail, { ...build, relevant: false }, complete)).toContain(
    "False completion",
  ));
test("failed reinstall", () =>
  expect(
    check(install, remove, { ...install, status: "failed" }).retention,
  ).toBe("Removed"));
test("usage entirely absent", () =>
  expect(check({ ...read, tokens: undefined }).metrics.input).toBeNull());
test("successful retry leaves historical loop", () =>
  expect(check(fail, fail, fail, recovery, fail).metrics.repeated).toBe(3));
test("no explicit outcome", () => expect(check(build).outcome).toBe("Unknown"));
test("oversize event array", () =>
  expect(() => parse(JSON.stringify(run(...Array(2001).fill(read))))).toThrow(
    /events/,
  ));
test("unsafe length", () =>
  expect(() =>
    parse(JSON.stringify(run({ ...read, input: "x".repeat(50001) }))),
  ).toThrow(/input/));
test("cross-run divergence", () =>
  expect(divergence(analyze(base), analyze(guided))).toBe(2));
