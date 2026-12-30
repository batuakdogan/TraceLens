import { z } from "zod";
export const types = [
  "read",
  "docs",
  "install",
  "edit",
  "command",
  "tool",
  "build",
  "test",
  "remove",
  "complete",
] as const;
const label = z.string().min(1).max(256).regex(/\S/),
  body = z.string().max(50000),
  number = z.number().finite().nonnegative().max(1e12);
export const eventSchema = z.strictObject({
  id: label,
  type: z.enum(types),
  start: number,
  duration: number,
  operation: label,
  status: z.enum(["success", "failed", "unknown"]),
  input: body.optional(),
  output: body.optional(),
  error: z.strictObject({ message: body, code: label.optional() }).optional(),
  path: label.optional(),
  dependency: label.optional(),
  symbol: label.optional(),
  verification: z.enum(["passed", "failed"]).optional(),
  relevant: z.boolean().optional(),
  tokens: z
    .strictObject({ input: number.int(), output: number.int() })
    .optional(),
});
export const schema = z
  .strictObject({
    id: label,
    task: label,
    agent: label,
    model: label,
    sdk: label,
    version: label,
    synthetic: z.boolean(),
    events: z.array(eventSchema).min(1).max(2000),
  })
  .superRefine(({ events }, ctx) => {
    const ids = new Set();
    events.forEach(({ id }, i) => {
      if (ids.has(id))
        ctx.addIssue({
          code: "custom",
          path: ["events", i, "id"],
          message: "Duplicate event ID",
        });
      ids.add(id);
    });
  });
export type AgentRun = z.infer<typeof schema>;
export type Event = z.infer<typeof eventSchema>;
export function parse(text: string) {
  let value;
  try {
    value = JSON.parse(text);
  } catch {
    throw Error("Malformed JSON. Check quotes, brackets and commas.");
  }
  const result = schema.safeParse(value);
  if (!result.success)
    throw Error(
      result.error.issues
        .slice(0, 10)
        .map((i) => i.path.join(".") + " — " + i.message)
        .join("\n"),
    );
  return result.data;
}
