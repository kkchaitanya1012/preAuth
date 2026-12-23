import type { Audience } from "./schema";

/** The link of one guide. Actions are sorted, so the same choice always gives the same link. Safe to use in the browser. */
export const guideLink = (overviewSlug: string, actionIds: string[], audience: Audience) =>
  `${overviewSlug}_${[...new Set(actionIds)].sort().join(".")}_${audience}`;

export const hrefOf = (slug: string) => `/?guide=${encodeURIComponent(slug)}`;
