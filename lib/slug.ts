import { actionIdSchema, audienceSchema, type Audience } from "./schema";
import { guideLink } from "./guide-link";
import { normaliseDomain } from "./net";

/**
 * "slack.com" is an app's overview. "slack.com_read-messages.send-messages_customers" is one guide.
 * "_" cannot appear in the domains or action ids accepted here, so the parts always split cleanly.
 */
export function overviewSlug(domain: string): string {
  const d = normaliseDomain(domain);
  if (!d || d.includes("_")) throw new Error("Invalid domain");
  return d;
}

export const guideSlug = (domain: string, actions: string[], audience: Audience) =>
  guideLink(overviewSlug(domain), actionIdSchema.array().min(1).max(8).parse(actions), audience);

export type Parsed = { domain: string; guide: { actions: string[]; audience: Audience } | null };

export function parseSlug(slug: string): Parsed | null {
  const [domain, a, u, ...rest] = slug.split("_");
  if (!domain || rest.length || normaliseDomain(domain) !== domain) return null;
  if (a === undefined) return { domain, guide: null };
  const actions = actionIdSchema.array().min(1).max(8).safeParse(a.split("."));
  const audience = audienceSchema.safeParse(u);
  if (!actions.success || !audience.success) return null;
  // Only the sorted form is a real link, so one choice cannot be paid for twice under two names.
  return guideLink(domain, actions.data, audience.data) === slug ? { domain, guide: { actions: actions.data, audience: audience.data } } : null;
}

/** Turn action names into short, unique ids for links. */
export function actionIds(names: string[]): string[] {
  const used = new Set<string>();
  return names.map((name) => {
    const base =
      name
        .normalize("NFKD")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .slice(0, 36)
        .replace(/^-+|-+$/g, "") || "action";
    let id = base;
    for (let n = 2; used.has(id); n++) id = `${base}-${n}`;
    used.add(id);
    return id;
  });
}
