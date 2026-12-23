import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { appSchema, type App } from "./schema";
import { env } from "./env";

const TTL_MS = 60 * 60 * 1000;

const mac = (purpose: string, value: string) => {
  const secret = env.secret();
  if (!secret) throw new Error("APP_SECRET is not set");
  return createHmac("sha256", secret).update(`${purpose}:${value}`).digest("base64url");
};

/** A visitor may only start a run for a match this server offered, so names cannot be forged. */
export function signApp(app: App, now = Date.now()): string {
  const body = Buffer.from(JSON.stringify({ app, exp: now + TTL_MS })).toString("base64url");
  return `${body}.${mac("match", body)}`;
}

export function openApp(token: string, now = Date.now()): App | null {
  const [body, sig, extra] = token.split(".");
  if (!body || !sig || extra !== undefined) return null;
  const want = Buffer.from(mac("match", body));
  const got = Buffer.from(sig);
  if (want.length !== got.length || !timingSafeEqual(want, got)) return null;
  try {
    const data = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
    if (typeof data.exp !== "number" || data.exp < now) return null;
    return appSchema.parse(data.app);
  } catch {
    return null;
  }
}

export const hashVisitor = (ip: string) => mac("visitor", ip);
