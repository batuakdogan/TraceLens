# TraceLens

TraceLens is an independent, browser-based workspace for investigating coding agent execution traces. Explore a run, compare two execution paths, or evaluate a trace against configurable integration requirements. TraceLens reads logs and never runs an agent.

![TraceLens showing the first invalid Orbit UI import](docs/1440.png)

[Compact desktop](docs/1280.png) · [Mobile](docs/390.png)

## Try it locally

Use Node.js 22.21 or newer in the 22.x series and npm.

```sh
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000). The initial synthetic run passes its final application build after removing the requested SDK. Open **Findings** to inspect the removal, then **Compare Runs** to see where the guided example first diverges. All examples, SDK names, agents and usage figures are fictional. They are unsuitable for benchmarking.

- Search and filter events, expand raw data, copy inputs and outputs, and follow supporting evidence.
- Import two files separately to compare them. Exports apply to the active Explorer run. JSON includes the original trace and may contain sensitive values.
- Adjust thresholds and illustrative prices in analysis settings. Defaults are $3 per million input tokens and $15 per million output tokens.
- Imports stay in tab memory until reload. No database, environment variables, external APIs or accounts are needed.

## Trace format

Download a complete example from **Documentation**. This minimal synthetic file is also valid.

```json
{
  "id": "run_minimal",
  "synthetic": true,
  "task": "Install Orbit UI",
  "agent": "CodeAgent",
  "model": "Atlas-4",
  "sdk": "@orbit/ui",
  "version": "2.4.0",
  "events": [
    {
      "id": "e1",
      "type": "install",
      "operation": "Install dependency",
      "start": 0,
      "duration": 820,
      "status": "success",
      "dependency": "@orbit/ui",
      "input": "npm install @orbit/ui@2.4.0",
      "output": "Installed",
      "tokens": { "input": 213, "output": 54 }
    }
  ]
}
```

All top-level fields are required. Files may contain up to 2,000,000 bytes and 1–2,000 events. Unknown fields are rejected. See [the Zod schema](src/lib/schema.ts).

| Event fields | Meaning |
| --- | --- |
| id, operation | Unique event identifier and operation label |
| start, duration | Nonnegative milliseconds on a common clock |
| type | read, docs, install, edit, command, tool, build, test, remove or complete |
| status | success, failed or unknown. A complete event records the explicit task outcome. |
| input, output, error | Optional strings for input and output. Optional error object with message and optional code. |
| path, dependency, symbol | Optional target identifiers. Use the exact SDK package name in dependency. An SDK-tagged read represents source inspection. |
| verification, relevant | Optional passed or failed result overrides status for verification. Set relevant to false to exclude unrelated checks or changes. |
| tokens | Optional per-event object containing integer input and output counts |

Numbers range from 0 to 10¹². Input, output and error messages allow 50,000 characters each. Other free-text fields allow 1–256. Imported strings are displayed as text. Trace URLs are never fetched.

## Analysis and limits

Events are ordered by start time, preserving file order on ties. Elapsed time spans the earliest start through the latest end. Counts include completion events. Missing usage yields partial subtotals and unknown total cost. Usage must be incremental per event.

- Three equivalent failures by default form a loop. Operation, target, code and normalized message distinguish signatures. Normalization removes common timestamp, temporary path and line variations. Success ends an equivalent sequence. Loop tokens count each affected event once.
- SDK-specific error codes and messages identify API failures. The absence of a prior observed SDK lookup is a heuristic. Repeated reads or searches without observed relevant changes suggest possible inefficiency.
- Successful SDK use followed by removal suggests abandonment unless later installation or use is observed. Retention and task outcome are assessed separately.
- A relevant passing check must follow the last successful change. A completion claim with outstanding failed verification is flagged. Missing verification alone leaves completion unverified.
- Comparison aligns paths by step and reports changes relative to run A. Zero baselines have no percentage. Overlapping work, incomplete metadata, stale logs and unrelated checks can obscure true dependencies. Findings cannot establish intent or causality.

## Architecture and checks

Next.js App Router, strict TypeScript, Tailwind CSS, locally packaged Geist fonts, Lucide and Recharts. The client workspace lives in [src/app](src/app), with views in [src/components](src/components). [src/lib](src/lib) contains the React-independent analysis, validation, comparison and report code. All [synthetic examples](src/data/examples.ts) pass through the same schema and rules.

```sh
npm run typecheck
npm run lint
npm test
npm run build
npm start
```

For Vercel, import the repository with the default Next.js preset and project root. No additional services or secrets are required.

Built by [Batu Akdoğan](https://github.com/batuakdogan).
