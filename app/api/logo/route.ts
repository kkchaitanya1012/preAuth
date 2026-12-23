import { normaliseDomain } from "@/lib/net";

const TYPES = new Set(["image/x-icon", "image/vnd.microsoft.icon", "image/png", "image/jpeg", "image/gif", "image/webp"]);
const MAX_BYTES = 200_000;

/** Fetches from one fixed icon host only. The visitor chooses a domain name, never an address. */
export async function GET(req: Request) {
  const asked = new URL(req.url).searchParams.get("domain") ?? "";
  const domain = normaliseDomain(asked);
  const missing = () => new Response(null, { status: 404, headers: { "cache-control": "public, max-age=86400" } });
  if (!domain || domain !== asked) return missing();
  try {
    const res = await fetch(`https://icons.duckduckgo.com/ip3/${domain}.ico`, { redirect: "error", signal: AbortSignal.timeout(5000) });
    const type = res.headers.get("content-type")?.split(";")[0] ?? "";
    // This host answers 404 with a generic picture. The page shows the first letter instead.
    if (!res.ok || !TYPES.has(type) || Number(res.headers.get("content-length") ?? 0) > MAX_BYTES) return missing();
    const bytes = await res.arrayBuffer();
    if (bytes.byteLength > MAX_BYTES) return missing();
    return new Response(bytes, { headers: { "content-type": type, "cache-control": "public, max-age=604800, s-maxage=604800" } });
  } catch {
    return missing();
  }
}
