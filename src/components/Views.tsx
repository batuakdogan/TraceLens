import { useState } from "react";
import { analyze, delta, divergence, type Analysis } from "../lib/analysis";
import type { AgentRun } from "../lib/schema";
import { Fields, fmt, type Config } from "./shared";
export type Item = { name: string; run: AgentRun };
type Go = (index: number, id: string) => void;
export function Compare({
  items,
  s,
  go,
}: {
  items: Item[];
  go: Go;
  s: Config["s"];
}) {
  const [pair, set] = useState([0, 1]);
  const runs = pair.map((i) => items[i].run),
    both = runs.map((r) => analyze(r, s)),
    [a, b] = both,
    d = divergence(a, b);
  return (
    <div className="panel wide">
      <h2>Compare runs</h2>
      <p>
        Local comparison · Examples are synthetic and do not represent model
        benchmarks.
      </p>
      {(runs[0].task !== runs[1].task ||
        runs[0].sdk !== runs[1].sdk ||
        runs[0].version !== runs[1].version) && (
        <p className="Medium">
          Tasks or SDKs differ. These runs may not be comparable.
        </p>
      )}
      <div className="tablewrap">
        <table>
          <thead>
            <tr>
              <th>Metric</th>
              {pair.map((v, i) => (
                <th key={i}>
                  Run {"AB"[i]} · {runs[i].synthetic ? "Synthetic" : "Imported"}
                  <br />
                  <select
                    aria-label={"Run " + "AB"[i]}
                    value={v}
                    onChange={(e) =>
                      set(pair.map((x, j) => (j === i ? +e.target.value : x)))
                    }
                  >
                    {items.map((x, j) => (
                      <option key={j} value={j}>
                        {x.name}
                      </option>
                    ))}
                  </select>
                </th>
              ))}
              <th>Change (B − A)</th>
            </tr>
          </thead>
          <tbody>
            {(["outcome", "retention", "verification"] as const).map((k, i) => (
              <tr key={k}>
                <td>{["Task outcome", "SDK retention", "Verification"][i]}</td>
                <td>{a[k]}</td>
                <td>{b[k]}</td>
                <td>{a[k] === b[k] ? "Equal" : "Changed"}</td>
              </tr>
            ))}
            {(
              [
                "steps",
                "tokens",
                "cost",
                "duration",
                "failed",
                "loops",
              ] as const
            ).map((k, i) => {
              const x = a.metrics[k],
                y = b.metrics[k],
                diff = delta(x, y);
              const display = (n: number | null) =>
                k === "cost" && n !== null ? "$" + n.toFixed(5) : fmt(n);
              return (
                <tr key={k}>
                  <td>
                    {
                      [
                        "Steps",
                        "Total tokens",
                        "Estimated USD",
                        "Duration (ms)",
                        "Failed operations",
                        "Failure loops",
                      ][i]
                    }
                  </td>
                  {[x, y].map((n, j) => (
                    <td key={j}>
                      {display(n)}
                      <div
                        className="bar"
                        style={{
                          width:
                            (100 * (n ?? 0)) /
                              Math.max(x ?? 0, y ?? 0, 0.000001) +
                            "%",
                          background: j ? "#54baa1" : "#6595ef",
                        }}
                      />
                    </td>
                  ))}
                  <td>
                    {diff
                      ? display(diff.absolute) +
                        (diff.percent === null
                          ? ""
                          : " (" + diff.percent.toFixed(1) + "%)")
                      : "—"}
                  </td>
                </tr>
              );
            })}
            <tr>
              <td>Failure categories</td>
              {both.map((r, i) => (
                <td key={i}>
                  {[...new Set(r.findings.map((f) => f.category))].map((c) => (
                    <button
                      key={c}
                      className="link"
                      onClick={() =>
                        go(
                          pair[i],
                          r.findings.find((f) => f.category === c)!.events[0],
                        )
                      }
                    >
                      {c}
                    </button>
                  ))}
                  {!r.findings.length && "None"}
                </td>
              ))}
            </tr>
            <tr>
              <td>First divergence</td>
              {both.map((r, i) => (
                <td key={i}>
                  <button
                    className="link"
                    onClick={() =>
                      go(pair[i], (r.events[d] ?? r.events.at(-1)!).id)
                    }
                  >
                    {d < 0
                      ? "Same path · Open trace"
                      : r.events[d]
                        ? "Step " + (d + 1) + " · " + r.events[d].operation
                        : "Run ended"}
                  </button>
                  {r.events[d]?.input}
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}
export function Evaluations({
  a,
  open,
  ...config
}: Config & { a: Analysis; open: (id: string) => void }) {
  const [active, set] = useState("");
  return (
    <div className="panel wide">
      <h2>Evaluations</h2>
      <Fields {...config} />
      <div className="line">
        {["Pass", "Fail", "Unknown"].map((v, i) => (
          <span key={v} className={"pill " + v}>
            {a.evaluations.filter((e) => e.result === v).length}{" "}
            {["passed", "failed", "unknown"][i]}
          </span>
        ))}
      </div>
      <div className="tablewrap">
        <table>
          <thead>
            <tr>
              {["Rule", "Result", "Severity", "Evidence"].map((t) => (
                <th key={t}>{t}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {a.evaluations.map((e) => (
              <tr
                key={e.name}
                onClick={() => set(active === e.name ? "" : e.name)}
              >
                <td>
                  <button>{e.name}</button>
                  <p>{e.description}</p>
                </td>
                <td className={e.result}>{e.result}</td>
                <td>{e.severity}</td>
                <td>
                  {e.events.length} events{" "}
                  {active === e.name &&
                    e.events.map((id) => (
                      <button
                        key={id}
                        className="link"
                        onClick={() => open(id)}
                      >
                        {id} · {a.events.find((x) => x.id === id)?.operation}
                      </button>
                    ))}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
