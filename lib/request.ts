import "server-only";
import { hashVisitor } from "./sign";

const MAX_BODY = 8_000;

/** Refuse other sites' pages and oversized bodies before doing any work. */
export async function readJson(req: Request): Promise<unknown> {
  const origin = req.headers.get("origin");
  if (!origin || !URL.canParse(origin) || new URL(origin).host !== req.headers.get("host")) return undefined;
  if (!req.headers.get("content-type")?.startsWith("application/json")) return undefined;
  if (Number(req.headers.get("content-length") ?? MAX_BODY + 1) > MAX_BODY) return undefined;
  const text = await req.text();
  if (text.length > MAX_BODY) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

/** On Vercel the platform sets this header and overwrites any value the visitor sends. */
export function visitorOf(req: Request): string {
  const ip = (req.headers.get("x-vercel-forwarded-for") ?? "local").split(",")[0]!.trim();
  // One IPv6 customer usually holds a whole /64, so count that as one visitor.
  return hashVisitor(ip.includes(":") ? expandV6(ip).slice(0, 4).join(":") : ip);
}

export function expandV6(ip: string): string[] {
  const [head = "", tail] = ip.toLowerCase().split("::");
  const a = head ? head.split(":") : [];
  const b = tail ? tail.split(":") : [];
  const fill = tail === undefined ? 0 : Math.max(0, 8 - a.length - b.length);
  return [...a, ...Array<string>(fill).fill("0"), ...b].map((h) => h.replace(/^0+(?=.)/, ""));
}

export const LIMIT_MESSAGES = {
  daily: "Today's live runs are used up. Try again tomorrow. Saved guides still open.",
  visitor: "You have used your live runs for today. Try again tomorrow. Saved guides still open.",
  busy: "Other runs are in progress. Try again in a few minutes.",
} as const;

export const fail = (status: number, message: string) =>
  Response.json({ message }, { status, headers: { "cache-control": "no-store" } });
