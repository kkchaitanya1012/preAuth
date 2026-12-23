import type { Effort, Guide, Need, Step } from "./schema";

/** Working minutes behind each size. These are our estimates, never a provider's figures. */
const RANGE: Record<Exclude<Effort, "open">, [number, number]> = { minutes: [5, 30], hours: [60, 240], days: [480, 1440] };

const inWords = (m: number, round: (n: number) => number): [number, string] =>
  m < 60 ? [Math.max(5, round(m / 5) * 5), "minute"] : m < 480 ? [round(m / 60), "hour"] : [round(m / 480), "working day"];
const plural = (n: number, unit: string) => `${n} ${unit}${n === 1 ? "" : "s"}`;

/** "1 to 3 working days". Null when no step has a size. */
export function workRange(steps: Step[]): string | null {
  const sized = steps.filter((s) => s.kind !== "wait" && s.effort !== "open").map((s) => RANGE[s.effort as keyof typeof RANGE]);
  if (!sized.length) return null;
  const [a, ua] = inWords(sized.reduce((t, r) => t + r[0], 0), Math.floor);
  const [b, ub] = inWords(sized.reduce((t, r) => t + r[1], 0), Math.ceil);
  return ua === ub ? (a === b ? `about ${plural(a, ua)}` : `${a} to ${plural(b, ub)}`) : `${plural(a, ua)} to ${plural(b, ub)}`;
}

export type StepRef = { n: number; title: string };

/** What a developer wants to know first. Everything here is counted from the steps, not written by a model. */
export function expectations(g: Pick<Guide, "steps" | "gates">) {
  const refs = (test: (s: Step) => boolean): StepRef[] => g.steps.flatMap((s, i) => (test(s) ? [{ n: i + 1, title: s.title }] : []));
  const needs = new Map<Need, StepRef[]>();
  g.steps.forEach((s, i) => s.needs.forEach((n) => needs.set(n, [...(needs.get(n) ?? []), { n: i + 1, title: s.title }])));
  return {
    agent: refs((s) => s.owner === "agent").length,
    draft: refs((s) => s.owner === "draft").length,
    you: refs((s) => s.owner === "you"),
    work: workRange(g.steps),
    noFixedTime: refs((s) => s.effort === "open" && s.kind !== "wait"),
    waiting: Object.values(g.gates).filter((x) => x !== null).filter((x) => x.waiting && !/^(none|no wait\w*|n\/a|not .*)\.?$/i.test(x.waiting)),
    needs: [...needs],
  };
}
