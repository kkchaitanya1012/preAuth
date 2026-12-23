import "server-only";
import { randomBytes } from "node:crypto";
import { z } from "zod";
import type { Budget } from "./budget";
import { env } from "./env";

export type ToolCall = { id: string; type: "function"; function: { name: string; arguments: string } };
export type Message =
  | { role: "system" | "user"; content: string }
  | { role: "assistant"; content: string | null; tool_calls?: ToolCall[] }
  | { role: "tool"; tool_call_id: string; content: string };
export type Tool = { name: string; description: string; schema: z.ZodType };

const response = z.object({
  choices: z
    .array(
      z.object({
        finish_reason: z.string().nullish(),
        message: z.object({
          content: z.string().nullish(),
          tool_calls: z
            .array(z.object({ id: z.string(), function: z.object({ name: z.string(), arguments: z.string() }) }))
            .nullish(),
        }),
      }),
    )
    .min(1),
  usage: z.object({ cost: z.number().nullish() }).nullish(),
});

type Ask = { model: string; messages: Message[]; tools: Tool[]; maxTokens: number; signal: AbortSignal; budget?: Budget };

export async function chat(a: Ask): Promise<{ content: string | null; calls: ToolCall[] }> {
  const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${env.openrouter()}` },
    body: JSON.stringify({
      model: a.model,
      messages: a.messages,
      max_tokens: a.maxTokens,
      tools: a.tools.map((t) => ({
        type: "function",
        function: { name: t.name, description: t.description, parameters: z.toJSONSchema(t.schema, { io: "input" }) },
      })),
      // Some models refuse a forced tool. Callers narrow the tool list and check the result instead.
      tool_choice: "auto",
      usage: { include: true },
    }),
    signal: AbortSignal.any([a.signal, AbortSignal.timeout(120_000)]),
  });
  if (!res.ok) {
    const why = z.object({ error: z.object({ message: z.string() }) }).safeParse(await res.json().catch(() => null));
    throw new Error(`OpenRouter returned ${res.status}: ${why.success ? why.data.error.message.slice(0, 300) : "no reason given"}`);
  }
  const json = response.parse(await res.json());
  a.budget?.spend(json.usage?.cost ?? 0);
  const m = json.choices[0]!.message;
  if (json.choices[0]!.finish_reason === "length") console.warn(`${a.model}: the answer was cut off at ${a.maxTokens} tokens`);
  return {
    content: m.content ?? null,
    calls: (m.tool_calls ?? []).map((c) => ({ id: c.id, type: "function", function: c.function })),
  };
}

/** One answer in a fixed shape. Broken output is retried once, then the run fails. */
export async function structured<S extends z.ZodType>(
  a: Omit<Ask, "tools"> & { name: string; description: string; schema: S },
): Promise<z.output<S>> {
  const tool: Tool = { name: a.name, description: a.description, schema: a.schema };
  const ask: Message = { role: "user", content: `Answer by calling ${a.name} once. Do not reply in text.` };
  let messages = [...a.messages, ask];
  for (let attempt = 0; ; attempt++) {
    const { calls } = await chat({ ...a, messages, tools: [tool] });
    const call = calls.find((c) => c.function.name === a.name);
    const parsed = a.schema.safeParse(call ? safeJson(call.function.arguments) : undefined);
    if (parsed.success) return parsed.data;
    if (attempt === 1) throw new Error("Model output did not match the schema");
    const problems = parsed.error.issues.slice(0, 6).map((i) => `${i.path.join(".")}: ${i.message}`).join("\n");
    messages = [...a.messages, { role: "user", content: `Your last answer was rejected:\n${problems}\nCall ${a.name} again with every field valid.` }];
  }
}

export function safeJson(s: string): unknown {
  try {
    return JSON.parse(s);
  } catch {
    return undefined;
  }
}

/** Marks outside text with a tag it cannot guess. This lowers risk; the real limits are in code. */
export function untrusted(source: string, text: string): string {
  const id = randomBytes(6).toString("hex");
  return `<untrusted id="${id}" source=${JSON.stringify(source)}>\n${text}\n</untrusted id="${id}">`;
}
