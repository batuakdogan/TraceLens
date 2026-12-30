"use client";
import { useState, useRef } from "react";
import {
  Box,
  Upload,
  Download,
  BookOpen,
  ShieldCheck,
  GitCompareArrows,
  Workflow,
  ListChecks,
  ChevronDown,
  X,
  Hash,
  Bot,
  Cpu,
  Package,
  Clock3,
  Database,
  Settings2,
} from "lucide-react";
import { examples, names } from "../data/examples";
import { analyze, defaults } from "../lib/analysis";
import { parse, types, type AgentRun } from "../lib/schema";
import { report } from "../lib/report";
import { Explorer } from "../components/Explorer";
import { Compare, Evaluations } from "../components/Views";
import { Fields, time } from "../components/shared";
function save(text: string, ext = "json", name = "tracelens-report") {
  const el = document.createElement("a");
  el.href = URL.createObjectURL(
    new Blob([text], {
      type: ext === "json" ? "application/json" : "text/markdown",
    }),
  );
  el.download = name + "." + ext;
  el.click();
  setTimeout(() => URL.revokeObjectURL(el.href), 3000);
}
const sample = () =>
  save(JSON.stringify(examples[0], null, 2), "json", "synthetic-trace");
export default function Home() {
  const [items, update] = useState(
      examples.map((run, i) => ({ name: names[i], run })),
    ),
    [index, set] = useState(0),
    [view, show] = useState(0),
    [s, configure] = useState(defaults),
    [initial, pick] = useState("evt_05"),
    [modal, title] = useState(""),
    [preview, stage] = useState<AgentRun>(),
    [error, warn] = useState("");
  const dialog = useRef<HTMLDialogElement>(null),
    generation = useRef(0);
  const run = items[index].run,
    a = analyze(run, s);
  function open(name: string) {
    generation.current++;
    title(name);
    stage(undefined);
    warn("");
    dialog.current?.showModal();
  }
  function go(i: number, id?: string) {
    const list = items[i].run.events;
    set(i);
    pick(id ?? list.find((e) => e.status === "failed")?.id ?? list[0].id);
    show(0);
    dialog.current?.close();
  }
  async function load(file?: File) {
    if (!file) return;
    const current = ++generation.current;
    stage(undefined);
    warn("");
    try {
      if (file.size > 2000000) throw Error("Maximum size is 2 MB.");
      const text = await file.text();
      if (current === generation.current) stage(parse(text));
    } catch (e) {
      warn((e as Error).message);
    }
  }
  const buttons = [
    ["Load example", Box],
    ["Import JSON", Upload],
    ["Export report", Download],
    ["Documentation", BookOpen],
  ] as const;
  return (
    <>
      <header>
        <div className="wrap line">
          <svg
            width="29"
            height="30"
            viewBox="0 0 30 30"
            fill="none"
            aria-hidden
          >
            <path d="M2 9 15 2 28 9 15 16Z" fill="#80adff" />
            <path
              d="m2 15 13 7 13-7M2 21l13 7 13-7"
              stroke="#508dfb"
              strokeWidth="3.4"
              strokeLinejoin="round"
            />
          </svg>
          <b>TraceLens</b>
          <small>Developer preview</small>
          <div className="actions">
            {buttons.map(([t, I], i) => (
              <button
                aria-label={t}
                key={t}
                className={i === 3 ? "" : "btn"}
                onClick={() => open(t)}
                title={t}
              >
                <I />
                <span>{t}</span>
                {!i && <ChevronDown />}
              </button>
            ))}
          </div>
        </div>
      </header>
      <nav>
        <div className="wrap line">
          {(
            [
              ["Trace Explorer", Workflow],
              ["Compare Runs", GitCompareArrows],
              ["Evaluations", ListChecks],
            ] as const
          ).map(([t, I], i) => (
            <button
              key={t}
              className={view === i ? "on" : ""}
              onClick={() => show(i)}
            >
              <I />
              {t}
            </button>
          ))}
          <span className="ml-auto line">
            <ShieldCheck />
            Processed locally
          </span>
        </div>
      </nav>
      <main className="wrap">
        {view !== 1 && (
          <>
            <div className="line title flex-wrap">
              <h1>{run.task}</h1>
              <span className={"pill " + a.outcome}>{a.outcome}</span>
              {run.synthetic && (
                <span className="pill synthetic">
                  <Database />
                  Synthetic
                </span>
              )}
              <button
                className="ml-auto"
                aria-label="Analysis settings"
                title="Analysis settings"
                onClick={() => open("Analysis settings")}
              >
                <Settings2 />
              </button>
            </div>
            <div className="meta line flex-wrap">
              <span>
                <Hash />
                {run.id}
              </span>
              <span>
                <Bot />
                {run.agent}
              </span>
              <span>
                <Cpu />
                {run.model}
              </span>
              <span>
                <Package />
                {run.sdk} <b>v{run.version}</b>
              </span>
              <span>
                <Clock3 />
                {time(a.metrics.duration)}
              </span>
            </div>
          </>
        )}
        {view === 0 ? (
          <Explorer
            key={index + initial}
            a={a}
            initial={initial}
            rates={s}
            prices={() => open("Analysis settings")}
          />
        ) : view === 1 ? (
          <Compare items={items} s={s} go={go} />
        ) : (
          <Evaluations
            a={a}
            open={(id) => go(index, id)}
            s={s}
            set={configure}
          />
        )}
      </main>
      <footer className="wrap line">
        <a href="https://github.com/batuakdogan">Built by Batu Akdoğan</a>
        <span className="ml-auto">Synthetic examples · Local processing</span>
      </footer>
      <dialog ref={dialog}>
        <div className="heading">
          {modal}
          <button
            className="ml-auto"
            aria-label="Close"
            onClick={() => dialog.current?.close()}
          >
            <X />
          </button>
        </div>
        <div className="detail">
          {modal === "Load example" &&
            items.map(({ name, run }, i) => (
              <button className="option" key={i} onClick={() => go(i)}>
                {name}
                <small>
                  {run.synthetic ? "Synthetic" : "Imported"} ·{" "}
                  {run.events.length} steps
                </small>
              </button>
            ))}
          {modal === "Analysis settings" && (
            <>
              <h2>Run metrics</h2>
              <p>
                {a.metrics.successful} successful operations · {a.metrics.docs}{" "}
                documentation lookups · {a.metrics.loops} loops
              </p>
              <p>
                Usage recorded for {a.metrics.coverage} of {a.metrics.steps}{" "}
                events. Input {a.metrics.input ?? "unknown"} · Output{" "}
                {a.metrics.output ?? "unknown"} · Loop tokens{" "}
                {a.metrics.repeatTokens ?? "unknown"}
              </p>
              <h3>Evaluation thresholds</h3>
              <Fields s={s} set={configure} />
              <p>
                Configurable illustrative pricing in USD per million tokens.
                These are example rates only.
              </p>
              <Fields prices s={s} set={configure} />
              <button className="btn" onClick={() => configure(defaults)}>
                Restore defaults
              </button>
            </>
          )}
          {modal === "Export report" && (
            <>
              <p>Current run · {run.id}</p>
              <button className="option" onClick={() => save(report(run, s))}>
                JSON analysis report <Download />
              </button>
              <button
                className="option"
                onClick={() => save(report(run, s, true), "md")}
              >
                Markdown summary <Download />
              </button>
            </>
          )}
          {modal === "Import JSON" && (
            <>
              <label
                className="drop"
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  load(e.dataTransfer.files[0]);
                }}
              >
                Drop a JSON file here or choose a file · 2 MB maximum
                <input
                  type="file"
                  accept=".json"
                  onChange={(e) => load(e.target.files?.[0])}
                />
              </label>
              <p>
                Import each run separately, then select both in Compare Runs.
                Files stay in this tab.
              </p>
              {error && (
                <pre role="alert" className="failed">
                  {error}
                </pre>
              )}
              {preview && (
                <>
                  <pre>{JSON.stringify(preview, null, 2)}</pre>
                  <button
                    className="btn active"
                    onClick={() => {
                      update([
                        ...items,
                        {
                          run: preview,
                          name:
                            "Import " + (items.length - 4) + " · " + preview.id,
                        },
                      ]);
                      set(items.length);
                      pick(preview.events[0].id);
                      show(0);
                      dialog.current?.close();
                    }}
                  >
                    Apply trace
                  </button>
                </>
              )}
            </>
          )}
          {modal === "Documentation" && (
            <>
              <h2>Reading a trace</h2>
              <p>
                A trace records agent operations in start-time order. Examples
                use fictional SDKs and synthetic usage. Imported strings are
                displayed as text only.
              </p>
              <h3>JSON format</h3>
              <p>
                Required run strings are id, task, agent, model, sdk and
                version. Include synthetic (boolean) and events (1–2,000). Each
                event needs a unique id, operation, type, status (success,
                failed or unknown), start and duration in nonnegative
                milliseconds.
              </p>
              <p>
                Types include {types.join(", ")}. Optional input and output are
                strings. Supply path, symbol and dependency (exact SDK name) for
                matching. Error objects use message and optional code. Tokens
                require integer input and output. Use verification (passed or
                failed) for custom checks and relevant=false for unrelated
                checks or changes. Labels allow 256 characters, bodies 50,000.
                Numbers are capped at 10¹².
              </p>
              <h3>Interpreting evidence</h3>
              <p>
                Observed findings match logged errors, explicit failure,
                repeated signatures until recovery or completion without passing
                checks after changes. Mark SDK source reads with dependency.
                Missing observed documentation, possible duplicate reads and
                apparent abandonment are heuristics. Incomplete logs and
                mismatched targets can hide recoveries. A passing build alone
                cannot prove task completion.
              </p>
              <p>
                Settings control thresholds and illustrative USD rates. Partial
                usage leaves total cost unknown. Tiny bars follow up to 32
                recent steps and show duration, usage, failures, loop membership
                and illustrative cost respectively.
              </p>
            </>
          )}
          {["Documentation", "Import JSON"].includes(modal) && (
            <button className="link mt-4" onClick={sample}>
              <Download />
              Download sample JSON
            </button>
          )}
        </div>
      </dialog>
    </>
  );
}
