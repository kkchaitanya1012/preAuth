import { parseSlug } from "@/lib/slug";
import { getDoc } from "@/lib/store";

/** Lets a waiting page ask whether someone else's run has finished. */
export async function GET(req: Request) {
  const slug = new URL(req.url).searchParams.get("slug") ?? "";
  const ready = parseSlug(slug) !== null && (await getDoc(slug).catch(() => null)) !== null;
  return Response.json({ ready }, { headers: { "cache-control": "no-store" } });
}
