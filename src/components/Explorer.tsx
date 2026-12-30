import { useState, useRef, useEffect } from "react";
import { BarChart, Bar, Cell } from "recharts";
import {
  Search,
  ListFilter,
  ArrowDownToLine,
  FileText,
  BookOpen,
  PackagePlus,
  FilePenLine,
  Terminal,
  Blocks,
  Hammer,
  FlaskConical,
  PackageMinus,
  Flag,
  CircleCheck,
  CircleX,
  CircleHelp,
  Layers,
  Coins,
  Repeat2,
  DollarSign,
  Settings2,
  ListTree,
  PanelRight,
  ChevronDown,
  TriangleAlert,
  ChevronsUpDown,
} from "lucide-react";
import { types } from "../lib/schema";
import type { Analysis } from "../lib/analysis";
import { fmt, time, clock, Block } from "./shared";
const icons = {
  read: FileText,
  docs: BookOpen,
  install: PackagePlus,
  edit: FilePenLine,
  command: Terminal,
  tool: Blocks,
  build: Hammer,
  test: FlaskConical,
  remove: PackageMinus,
  complete: Flag,
};
const statuses = { success: CircleCheck, failed: CircleX, unknown: CircleHelp };
const num = (i: number) => String(i + 1).padStart(2, "0");
export function Explorer({
  a,
  initial,
  prices,
  rates,
}: {
  a: Analysis;
  initial: string;
  prices: () => void;
  rates: { input: number; output: number };
}) {
  const { events, metrics: m, findings } = a;
  const inspector = useRef<HTMLDivElement>(null);
  const [selected, select] = useState(initial),
    [query, search] = useState(""),
    [type, filter] = useState(""),
    [errors, toggle] = useState(false),
    [issues, tab] = useState(false),
    [severity, level] = useState(""),
    [expanded, expand] = useState("");
  const i = Math.max(
      0,
      events.findIndex((e) => e.id === selected),
    ),
    e = events[i],
    Icon = icons[e.type],
    Status = statuses[e.status];
  const linked = findings.filter((f) => f.events.includes(e.id));
  const timeline = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const pane = timeline.current;
    const row = document.getElementById("step-" + initial);
    if (
      pane &&
      row &&
      row.getBoundingClientRect().bottom > pane.getBoundingClientRect().bottom
    )
      pane.scrollTop =
        row.getBoundingClientRect().top -
        pane.getBoundingClientRect().top -
        pane.clientHeight / 2;
  }, [initial]);
  function choose(id: string, jump = false) {
    if (jump) {
      search("");
      filter("");
      toggle(false);
    }
    select(id);
    tab(false);
    inspector.current?.scrollTo(0, 0);
    requestAnimationFrame(() =>
      document
        .getElementById(window.innerWidth < 950 ? "inspector" : "step-" + id)
        ?.scrollIntoView({ block: "nearest" }),
    );
  }
  const first = events.find((x) => x.status === "failed");
  const rows = events
    .map((x, j) => ({ x, j }))
    .filter(
      ({ x }) =>
        (!type || x.type === type) &&
        (!errors || x.status === "failed") &&
        JSON.stringify(x).toLowerCase().includes(query.toLowerCase()),
    );
  const positions = new Map(events.map((event, index) => [event.id, index]));
  const stats = [
    ["Execution steps", m.steps, Layers, "#699cff"],
    [
      "Total tokens",
      m.tokens === null && m.coverage
        ? fmt((m.input ?? 0) + (m.output ?? 0)) + " partial"
        : fmt(m.tokens),
      Coins,
      "#86acff",
    ],
    ["Failed operations", m.failed, CircleX, "#f17a7f"],
    ["Repeated failures", m.repeated, Repeat2, "#e9b162"],
    [
      "Estimated cost",
      m.cost === null ? "Unknown" : "$" + m.cost.toFixed(4),
      DollarSign,
      "#58c9a0",
    ],
  ] as const;
  return (
    <>
      <div className="panel metrics">
        {stats.map(([label, value, Glyph, color], k) => {
          const data = events.slice(-32).map((x) => ({
            v: [
              x.duration,
              x.tokens ? x.tokens.input + x.tokens.output : 0,
              +(x.status === "failed"),
              +findings.some(
                (f) =>
                  f.category === "Repeated failure loop" &&
                  f.events.includes(x.id),
              ),
              x.tokens
                ? x.tokens.input * rates.input + x.tokens.output * rates.output
                : 0,
            ][k],
          }));
          return (
            <div key={label}>
              <div className="line">
                <Glyph />
                {label}
                {k === 4 && (
                  <button onClick={prices} aria-label="Configure pricing">
                    <Settings2 />
                  </button>
                )}
              </div>
              <div className="line justify-between">
                <strong className={String(value).length > 8 ? "long" : ""}>
                  {value}
                </strong>
                <BarChart
                  width={78}
                  height={24}
                  data={data}
                  margin={{ top: 0, left: 0, bottom: 0, right: 0 }}
                >
                  <Bar
                    dataKey="v"
                    isAnimationActive={false}
                    radius={1}
                    minPointSize={3}
                  >
                    {data.map(({ v }, j) => (
                      <Cell
                        key={j}
                        fill={v ? color : "#39404b"}
                        fillOpacity={v ? 0.78 : 1}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </div>
            </div>
          );
        })}
      </div>
      <div className="workspace">
        <div className="panel">
          <div className="heading">
            <ListTree />
            Execution timeline <small>{rows.length}</small>
            <button
              className="ml-auto link"
              disabled={!first}
              onClick={() => first && choose(first.id, true)}
            >
              <ArrowDownToLine />
              First failure
            </button>
          </div>
          <div className="tools">
            <label className="line grow">
              <Search />
              <input
                placeholder="Search events..."
                value={query}
                onChange={(e) => search(e.target.value)}
              />
            </label>
            <label className="line">
              <ListFilter />
              <select
                aria-label="Event type"
                value={type}
                onChange={(e) => filter(e.target.value)}
              >
                <option value="">All types</option>
                {types.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </label>
            <button
              className={"btn " + (errors ? "active" : "")}
              aria-pressed={errors}
              onClick={() => toggle(!errors)}
            >
              <CircleX />
              Errors only
            </button>
          </div>
          <div className="row labels">
            <span>#</span>
            <span>Time</span>
            <span>Operation</span>
            <span>Duration</span>
            <span>Tokens</span>
            <span>Status</span>
          </div>
          <div className="scroll" ref={timeline}>
            {!rows.length && <p>No matching events</p>}
            {rows.map(({ x, j }) => {
              const Glyph = icons[x.type],
                State = statuses[x.status];
              return (
                <div
                  key={x.id}
                  id={"step-" + x.id}
                  className={"entry " + (i === j ? "chosen" : "")}
                >
                  <button
                    className="row"
                    aria-pressed={i === j}
                    onClick={() => choose(x.id)}
                  >
                    <span>{num(j)}</span>
                    <span>{clock(x.start - events[0].start)}</span>
                    <span className="line">
                      <i className={x.type}>
                        <Glyph />
                      </i>
                      <span className="truncate">
                        <b>{x.operation}</b>
                        <em className="truncate">
                          {x.type === "edit"
                            ? x.path
                            : x.input || x.output || x.id}
                        </em>
                      </span>
                    </span>
                    <span>{time(x.duration)}</span>
                    <span>
                      {x.tokens ? fmt(x.tokens.input + x.tokens.output) : "—"}
                    </span>
                    <State aria-label={x.status} className={x.status} />
                  </button>
                  <button
                    className="expand"
                    aria-label={"Expand step " + (j + 1)}
                    aria-expanded={expanded === x.id}
                    onClick={() => expand(expanded === x.id ? "" : x.id)}
                  >
                    <ChevronDown />
                  </button>
                  {expanded === x.id && <pre>{JSON.stringify(x, null, 2)}</pre>}
                </div>
              );
            })}
          </div>
        </div>
        <div className="panel" id="inspector">
          <div className="heading tabs">
            <button className={!issues ? "on" : ""} onClick={() => tab(false)}>
              <PanelRight />
              Event inspector
            </button>
            <button className={issues ? "on" : ""} onClick={() => tab(true)}>
              <TriangleAlert />
              Findings <small>{findings.length}</small>
            </button>
          </div>
          <div ref={inspector} className="detail">
            {issues ? (
              <select
                aria-label="Severity"
                value={severity}
                onChange={(e) => level(e.target.value)}
              >
                <option value="">All severities</option>
                {["High", "Medium", "Low"].map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            ) : (
              <>
                <div className="line">
                  <i className={e.type}>
                    <Icon />
                  </i>
                  <h2>{e.operation}</h2>
                  <span className={"pill ml-auto " + e.status}>
                    <Status />
                    {e.status}
                  </span>
                </div>
                <div className="sub mono">
                  Step {num(i)} · {e.id} · {e.type}
                </div>
                <div className="facts">
                  <div>
                    Duration<b>{time(e.duration)}</b>
                  </div>
                  <div>
                    Input tokens<b>{fmt(e.tokens?.input ?? null)}</b>
                  </div>
                  <div>
                    Output tokens<b>{fmt(e.tokens?.output ?? null)}</b>
                  </div>
                </div>
                {e.path && (
                  <div className="line path">
                    <FileText />
                    {e.path}
                  </div>
                )}
                {e.error && (
                  <Block
                    title="Error message"
                    bad
                    value={[e.error.code, e.error.message]
                      .filter(Boolean)
                      .join(": ")}
                  />
                )}
                <Block title="Input" value={e.input ?? "Not recorded"} />
                <Block title="Output" value={e.output ?? "Not recorded"} />
                {a.related.has(e.id) && (
                  <button
                    className="link"
                    onClick={() => choose(a.related.get(e.id)!, true)}
                  >
                    <ChevronsUpDown />
                    Previous attempt · {a.related.get(e.id)}
                  </button>
                )}
                <h3>Associated findings ({linked.length})</h3>
              </>
            )}
            {(issues ? findings : linked)
              .filter((f) => !issues || !severity || severity === f.severity)
              .map((f) => (
                <article key={f.id}>
                  <button onClick={() => choose(f.events[0], true)}>
                    <TriangleAlert className={f.severity} />
                    {f.category}
                  </button>
                  <p>{f.description}</p>
                  <div>
                    {f.severity} severity · {f.basis} · {f.confidence}{" "}
                    confidence
                  </div>
                  <p>{f.action}</p>
                  <div className="line flex-wrap">
                    {f.events.map((id) => (
                      <button
                        className="link"
                        key={id}
                        onClick={() => choose(id, true)}
                      >
                        Step {num(positions.get(id)!)}
                      </button>
                    ))}{" "}
                    · {fmt(f.tokens)} tokens
                  </div>
                </article>
              ))}
            {issues &&
              !findings.some((f) => !severity || severity === f.severity) && (
                <p>No matching findings</p>
              )}
          </div>
        </div>
      </div>
    </>
  );
}
