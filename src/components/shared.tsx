import { useState } from "react";
import { Check, Copy } from "lucide-react";
import type { Settings } from "../lib/analysis";
export const fmt = (n: number | null) =>
  n === null ? "Unknown" : n.toLocaleString("en-US");
export const time = (ms: number) =>
  ms < 1000 ? ms + "ms" : (ms / 1000).toFixed(2) + "s";
export const clock = (ms: number) =>
  String(Math.floor(ms / 60000)).padStart(2, "0") +
  ":" +
  String(Math.floor(ms / 1000) % 60).padStart(2, "0") +
  "." +
  String(Math.floor(ms % 1000)).padStart(3, "0");
export function Block({
  title,
  value,
  bad = false,
}: {
  title: string;
  value: string;
  bad?: boolean;
}) {
  const [state, set] = useState("");
  return (
    <section className={bad ? "bad" : ""}>
      <div className="line justify-between">
        {title}
        <button
          aria-label={"Copy " + title}
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(value);
              set("Copied");
            } catch {
              set("Select text to copy");
            }
            setTimeout(() => set(""), 1800);
          }}
        >
          {state}
          {state === "Copied" ? <Check /> : <Copy />}
        </button>
      </div>
      <pre>{value}</pre>
    </section>
  );
}
export type Config = { s: Settings; set: (s: Settings) => void };
export function Fields({
  s,
  set,
  prices = false,
}: Config & { prices?: boolean }) {
  return (
    <div className="fields">
      {(prices
        ? (["input", "output"] as const)
        : (["tokens", "steps", "loop", "redundancy"] as const)
      ).map((k) => (
        <label key={k}>
          {
            {
              input: "Input USD / million",
              output: "Output USD / million",
              tokens: "Maximum tokens",
              steps: "Maximum steps",
              loop: "Failure threshold",
              redundancy: "Redundancy threshold",
            }[k]
          }
          <input
            type="number"
            value={s[k]}
            min={["loop", "redundancy"].includes(k) ? 2 : 0}
            step={prices ? 0.1 : 1}
            onChange={(e) => {
              const n = Number(e.target.value);
              if (Number.isFinite(n))
                set({
                  ...s,
                  [k]: Math.min(
                    1e12,
                    Math.max(
                      ["loop", "redundancy"].includes(k) ? 2 : 0,
                      prices ? n : Math.floor(n),
                    ),
                  ),
                });
            }}
          />
        </label>
      ))}
    </div>
  );
}
