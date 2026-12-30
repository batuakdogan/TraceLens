import type { AgentRun, Event } from "./schema";
export const defaults = {
  loop: 3,
  redundancy: 3,
  steps: 20,
  tokens: 20000,
  input: 3,
  output: 15,
};
export type Settings = typeof defaults;
type Severity = "High" | "Medium" | "Low";
export type Finding = {
  id: string;
  category: string;
  severity: Severity;
  confidence: "High" | "Moderate";
  basis: "Observed" | "Heuristic";
  description: string;
  events: string[];
  action: string;
  tokens: number | null;
};
export function normalize(s: string) {
  return s
    .replace(/\d{4}-\d\d-\d\dT[\d:.]+Z?|\d\d:\d\d:\d\d(?:\.\d+)?/g, "")
    .replace(/\/(?:private\/)?(?:tmp|var\/folders)\/[^\s:'"]+\//g, "/tmp/")
    .replace(/:\d+(?::\d+)?|\(\d+,\s*\d+\)|line \d+/gi, "")
    .replace(/\s+/g, " ")
    .trim();
}
export const target = (e: Event) =>
  JSON.stringify([
    e.type,
    normalize(e.operation),
    normalize(e.path ?? ""),
    e.dependency,
    e.symbol,
    ["command", "tool", "docs"].includes(e.type) || (!e.path && !e.dependency)
      ? normalize(e.input ?? "")
      : null,
  ]);
const total = (events: Event[]) =>
  events.some((e) => !e.tokens)
    ? null
    : events.reduce((n, e) => n + e.tokens!.input + e.tokens!.output, 0);
export function analyze(run: AgentRun, s = defaults) {
  const events = run.events.toSorted((a, b) => a.start - b.start),
    findings: Finding[] = [];
  function add(
    category: string,
    severity: Severity,
    description: string,
    list: Event[],
    action: string,
    inferred = false,
  ) {
    findings.push({
      id: category + "-" + list[0].id,
      category,
      severity,
      description,
      events: list.map((e) => e.id),
      action,
      basis: inferred ? "Heuristic" : "Observed",
      confidence: inferred ? "Moderate" : "High",
      tokens: total(list),
    });
  }
  // Clear active signatures on recovery while keeping historical groups for reporting.
  const loops = new Map<string, Event[]>(),
    reads = new Map<string, Event[]>(),
    groups: Event[][] = [],
    duplicates: Event[][] = [],
    open = new Map<string, Event>(),
    related = new Map<string, string>();
  const last = new Map<string, string>();
  let doc = false,
    gap = false,
    used: Event | undefined,
    removed: Event | undefined,
    claim: Event | undefined,
    change: Event | undefined,
    check: Event | undefined,
    failed: Event | undefined;
  const api: Event[] = [];
  for (const e of events) {
    const key = target(e),
      ok = e.status === "success",
      sdk = e.dependency === run.sdk,
      lookup = e.type === "docs" || (e.type === "read" && sdk);
    if (last.has(key)) related.set(e.id, last.get(key)!);
    last.set(key, e.id);
    if (ok) {
      for (const k of loops.keys())
        if (k.startsWith(key + "|")) loops.delete(k);
      open.delete(key);
      if (
        sdk &&
        e.type === "build" &&
        e.relevant !== false &&
        e.verification !== "failed"
      ) {
        for (const [k, v] of open)
          if (v.type === "build" && (!e.path || v.path === e.path))
            open.delete(k);
      }
      if (lookup && sdk && e.relevant !== false) doc = true;
      if (sdk && !lookup) {
        if (e.type === "remove") {
          if (used) removed = e;
        } else if (e.type === "install" || e.symbol || e.type === "edit") {
          used = e;
          removed = undefined;
        }
      }
      if (
        ["edit", "install", "remove"].includes(e.type) &&
        e.relevant !== false
      ) {
        // Edits invalidate passing evidence. An outstanding failure still needs a passing check.
        change = e;
        check = undefined;
        for (const [k, [r]] of reads)
          if (
            !e.path ||
            !r.path ||
            r.path === e.path ||
            (e.dependency && r.dependency === e.dependency)
          )
            reads.delete(k);
      }
      if (["read", "docs"].includes(e.type)) {
        const k =
          key + "|" + (e.type === "read" && e.path ? "" : (e.input ?? ""));
        if (!reads.has(k)) {
          const a: Event[] = [];
          reads.set(k, a);
          duplicates.push(a);
        }
        reads.get(k)!.push(e);
      }
    }
    if (e.status === "failed") {
      const message = e.error?.message || e.output || "",
        code = e.error?.code ?? "";
      const signature = normalize(message);
      if (signature || code) {
        const k = key + "|" + JSON.stringify([code, signature]);
        if (!loops.has(k)) {
          const a: Event[] = [];
          loops.set(k, a);
          groups.push(a);
        }
        loops.get(k)!.push(e);
      }
      if (sdk) {
        if (!doc && !gap && e.type !== "docs" && e.type !== "remove") {
          gap = true;
          add(
            "Documentation gap",
            "Medium",
            "No relevant documentation lookup or SDK source read was observed before this failure.",
            [e],
            "Check the versioned SDK examples.",
            true,
          );
        }
        if (
          /^(TS2305|TS2339|INVALID_IMPORT|UNKNOWN_METHOD|INVALID_ARGUMENT|MISSING_EXPORT|UNSUPPORTED_ARGUMENT)$/.test(
            code,
          ) ||
          /no exported member|property .*does not exist|unknown (api )?method|invalid (argument|import)|unsupported argument|missing export/i.test(
            message,
          )
        ) {
          api.push(e);
          open.set(key, e);
        }
      }
    }
    if (
      e.relevant !== false &&
      (e.verification || ["test", "build"].includes(e.type)) &&
      (e.verification || e.status !== "unknown")
    ) {
      check = e;
      failed =
        e.verification === "failed" || (!e.verification && !ok) ? e : undefined;
    }
    if (e.type === "complete") claim = e;
  }
  const repeated = groups.filter((g) => g.length >= s.loop);
  for (const g of repeated)
    add(
      "Repeated failure loop",
      "High",
      g.length + " equivalent attempts failed with the same error signature.",
      g,
      "Compare attempts and change the integration strategy.",
    );
  for (const e of api)
    add(
      "Invalid API usage",
      "High",
      e.error?.message || e.error?.code || e.output || "Invalid SDK call",
      [e],
      "Verify the exported symbols and call signature.",
    );
  if (removed && used)
    add(
      "SDK abandonment",
      "High",
      "The target SDK was removed and no later installation or use was observed.",
      [removed, used],
      "Confirm whether the task requires retaining the SDK.",
      true,
    );
  for (const g of duplicates)
    if (g.length >= s.redundancy)
      add(
        "Redundant operations",
        "Low",
        "Repeated reads or searches may duplicate earlier work.",
        g,
        "Review intervening changes and reuse results where appropriate.",
        true,
      );
  const done = claim?.status === "success",
    verified = !!check && !failed;
  if (claim && done && !verified)
    add(
      "Missing verification",
      "Medium",
      "Completion lacks passing verification after the last change.",
      [...(change ? [change] : []), claim],
      "Run a relevant build or test.",
    );
  if (claim && done && failed && failed.start <= claim.start)
    add(
      "False completion",
      "High",
      "Completion was claimed with a failed verification still outstanding.",
      [failed, claim],
      "Resolve the failure and verify again.",
    );
  if (claim?.status === "failed")
    add(
      "Failed task",
      "High",
      "The task was explicitly marked failed.",
      [claim],
      "Review the original acceptance criteria.",
    );
  const outcome =
    claim?.status === "failed"
      ? "Failed"
      : !done
        ? "Unknown"
        : verified && !removed
          ? "Verified"
          : "Unverified";
  const known = events.filter((e) => e.tokens),
    input = known.reduce((n, e) => n + e.tokens!.input, 0),
    output = known.reduce((n, e) => n + e.tokens!.output, 0);
  const tokens = total(events),
    metrics = {
      steps: events.length,
      duration:
        Math.max(...events.map((e) => e.start + e.duration)) - events[0].start,
      input: known.length ? input : null,
      output: known.length ? output : null,
      tokens,
      coverage: known.length,
      failed: events.filter((e) => e.status === "failed").length,
      successful: events.filter((e) => e.status === "success").length,
      repeated: repeated.flat().length,
      loops: repeated.length,
      repeatTokens: total(repeated.flat()),
      docs: events.filter((e) => e.type === "docs").length,
      cost:
        tokens === null ? null : (input * s.input + output * s.output) / 1e6,
    };
  const retention = removed ? "Removed" : used ? "Retained" : "Unknown",
    verification = verified ? "Passed" : failed ? "Failed" : "Unknown";
  function rule(
    name: string,
    description: string,
    result: boolean | null,
    list: Event[],
    severity: Severity = "High",
  ) {
    return {
      name,
      description,
      result: result === null ? "Unknown" : result ? "Pass" : "Fail",
      events: list.map((e) => e.id),
      severity,
    };
  }
  const evaluations = [
    rule(
      "Target SDK retained",
      "Observed installation or use remains in place.",
      used ? !removed : null,
      removed ? [removed] : used ? [used] : [],
    ),
    rule(
      "No repeated failure loops",
      "Fewer than " + s.loop + " matching failures per sequence.",
      repeated.length
        ? false
        : events.some(
              (e) =>
                e.status === "unknown" ||
                (e.status === "failed" &&
                  !e.error?.code &&
                  !e.error?.message &&
                  !e.output &&
                  e.type !== "complete"),
            )
          ? null
          : true,
      repeated.flat(),
      "Medium",
    ),
    rule(
      "Final verification successful",
      "Relevant check after the last change.",
      verified ? true : failed ? false : null,
      failed ? [failed] : check ? [check] : change ? [change] : [],
    ),
    rule(
      "Task completion verified",
      "Explicit completion with passing verification.",
      outcome === "Verified"
        ? true
        : outcome === "Failed" || (done && failed)
          ? false
          : null,
      claim ? [...(check ? [check] : []), claim] : [],
    ),
    rule(
      "No unresolved SDK API errors",
      "Equivalent operation recovered or SDK verified.",
      open.size ? false : used && verified && !removed ? true : null,
      open.size ? [...open.values()] : check ? [check] : [],
    ),
    rule(
      "Token budget respected",
      "At most " + s.tokens + " tokens.",
      tokens === null
        ? input + output > s.tokens
          ? false
          : null
        : tokens <= s.tokens,
      known,
      "Medium",
    ),
    rule(
      "Step budget respected",
      "At most " + s.steps + " events.",
      events.length <= s.steps,
      events,
      "Low",
    ),
  ];
  return {
    events,
    metrics,
    outcome,
    retention,
    verification,
    findings,
    evaluations,
    related,
  };
}
export type Analysis = ReturnType<typeof analyze>;
export function delta(a: number | null, b: number | null) {
  return a === null || b === null
    ? null
    : { absolute: b - a, percent: a ? ((b - a) / a) * 100 : null };
}
export function divergence(a: Analysis, b: Analysis) {
  const i = a.events.findIndex((e, i) => {
    const f = b.events[i];
    return (
      !f ||
      target(e) !== target(f) ||
      e.status !== f.status ||
      e.input !== f.input ||
      e.verification !== f.verification ||
      e.error?.message !== f.error?.message
    );
  });
  return i < 0 && b.events.length > a.events.length ? a.events.length : i;
}
