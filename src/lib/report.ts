import { analyze, type Settings } from "./analysis";
import type { AgentRun } from "./schema";
export function report(run: AgentRun, settings: Settings, md = false) {
  const { related, ...results } = analyze(run, settings);
  void related;
  if (!md)
    return JSON.stringify(
      { run, settings, ...results, events: undefined },
      null,
      2,
    );
  const safe = (v: string) =>
    v.replace(/[^\p{L}\p{N} ,.-]/gu, (c) => "&#" + c.codePointAt(0) + ";");
  return [
    "# TraceLens • " + safe(run.id),
    safe(run.task),
    run.synthetic ? "Synthetic example" : "Imported run",
    results.outcome +
      " / SDK " +
      results.retention +
      " / Verification " +
      results.verification,
    "## Metrics (ms, illustrative USD)",
    ...Object.entries(results.metrics).map(
      ([k, v]) => "- " + k + " = " + (v ?? "unknown"),
    ),
    "## Settings (prices per million tokens)",
    ...Object.entries(settings).map(([k, v]) => "- " + k + " = " + v),
    "## Findings",
    ...results.findings.map(
      (f) =>
        "- " +
        f.severity +
        " • " +
        f.category +
        " (" +
        f.basis +
        ") " +
        safe(f.events.join(", ")),
    ),
    "## Evaluations",
    ...results.evaluations.map((e) => "- " + e.result + " • " + e.name),
  ].join("\n\n");
}
