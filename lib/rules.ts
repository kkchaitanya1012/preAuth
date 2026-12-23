import { AUDIENCES, PERSON_ONLY_KINDS, VERDICTS, type AppAction, type Audience, type Cell, type Claim, type Draft, type Item, type Label, type Need, type OverviewDraft, type Step } from "./schema";

const PERSON_ONLY_TEXT =
  /\b(log ?in|sign ?in|otp|one[- ]time (?:code|password)|2fa|pay(?:ment)?|billing|credit card|purchase a|accept (?:the )?(?:\w+ ){0,3}(?:terms|agreement|polic)|sign (?:the |an? )?(?:\w+ ){0,2}(?:agreement|contract)|verify your (?:identity|domain|business|company|email|phone)|(?:business|identity|domain) verification|submit|apply for)\b/i;

/** A person has to appear, prove who they are or pay. */
const PERSON_ONLY_NEEDS: Need[] = ["video", "identity", "payment"];

/** Words a cited claim must contain before a step may say it needs this. */
const NEED_TEXT: Record<Need, RegExp> = {
  video: /\b(video|screen ?cast|screen recording|recording)/i,
  screenshots: /\bscreenshots?\b/i,
  test_account: /\b(test|demo|sandbox|reviewer)\b.{0,60}\b(accounts?|credentials?|access|login|workspace|app)\b|\binstall and test\b/i,
  manual_review: /\b(review|approv|vetted|vetting)/i,
  identity: /\b(identity|business|company|organi[sz]ation|domain|developer)\b.{0,30}\bverif|\bverif\w*\b.{0,30}\b(identity|business|company|organi[sz]ation|domain)\b/i,
  documents: /\b(documents?|certificate|registration number|legal entity|incorporation)\b/i,
  privacy_policy: /\b(privacy policy|terms of service|terms page|privacy page)\b/i,
  security: /\b(security (?:assessment|review|audit|questionnaire)|penetration test|CASA|SOC ?2)\b/i,
  payment: /\b(pay|payment|fee|paid|billing|subscription|\$\d)/i,
};

export function provenNeeds(needs: Need[], ids: string[], claims: Claim[]): Need[] {
  const cited = claims.filter((c) => ids.includes(c.id)).map((c) => `${c.claim} ${c.quote}`).join("\n");
  return [...new Set(needs)].filter((n) => NEED_TEXT[n].test(cited));
}

const HARDNESS = { easy: 0, review: 1, blocked: 2 } as const;

/**
 * A review is the provider checking by hand. Mark it on the submission and the wait, even if the Writer left it out,
 * and cite the verdict claim that says so.
 */
function withReview(step: Step, verdict: Draft["verdict"], verdictClaims: Claim[]): Step {
  if (verdict !== "review" || (step.kind !== "submission" && step.kind !== "wait") || step.needs.includes("video") || step.needs.length >= 5) return step;
  const proof = [...verdictClaims.filter((c) => step.claimIds.includes(c.id)), ...verdictClaims].find((c) => NEED_TEXT.manual_review.test(`${c.claim} ${c.quote}`));
  return proof && step.claimIds.length < 12 ? { ...step, needs: [...new Set([...step.needs, "manual_review" as const])], claimIds: [...new Set([...step.claimIds, proof.id])] } : step;
}

/** Several actions together are as hard as the hardest one. Null when none of them is settled. */
export function combine(actions: Pick<AppAction, "verdicts">[], audience: Audience): Cell | null {
  const cells = actions.map((a) => a.verdicts[audience]).filter((c): c is Cell & { verdict: keyof typeof HARDNESS } => c.verdict !== "unknown");
  if (!cells.length) return null;
  const hardest = cells.reduce((h, c) => (HARDNESS[c.verdict] > HARDNESS[h.verdict] ? c : h));
  const ids = new Set(cells.filter((c) => c.verdict === hardest.verdict).flatMap((c) => c.claimIds));
  return { ...hardest, claimIds: [...ids].slice(0, 12) };
}

/** Logins, codes, payments, legal terms, verification and submission always belong to a person. */
export function enforceOwner(step: Step): Step {
  const mustBePerson =
    (PERSON_ONLY_KINDS as readonly string[]).includes(step.kind) || PERSON_ONLY_TEXT.test(step.title) || step.needs.some((n) => PERSON_ONLY_NEEDS.includes(n));
  return mustBePerson ? { ...step, owner: "you" } : step;
}

const RANK: Record<Label, number> = { unverified: 0, community: 1, sourced: 2, tested: 3 };

/** A statement is only as strong as its weakest support. With none, it is Unverified. */
export function itemLabel(ids: string[], claims: Claim[]): Label {
  const found = ids.map((id) => claims.find((c) => c.id === id)).filter((c) => c !== undefined);
  if (!found.length || found.length !== ids.length) return "unverified";
  return found.reduce<Label>((low, c) => (RANK[c.label] < RANK[low] ? c.label : low), "tested");
}

function tools(claims: Claim[]) {
  const known = new Set(claims.map((c) => c.id));
  const strong = new Set(claims.filter((c) => RANK[c.label] >= RANK.sourced).map((c) => c.id));
  const keep = (ids: string[]) => [...new Set(ids.filter((id) => known.has(id)))];
  const item = (i: Item | null): Item | null => {
    if (!i) return null;
    const ids = keep(i.claimIds);
    return ids.length ? { ...i, claimIds: ids } : null;
  };
  const mcp = (m: Draft["mcp"]): Draft["mcp"] =>
    m && {
      url: item(m.url),
      whoMayConnect: item(m.whoMayConnect),
      registration: item(m.registration),
      tools: item(m.tools),
      tokenLifetime: item(m.tokenLifetime),
      fallback: item(m.fallback),
    };
  /** Every claim behind a verdict must be confirmed. One stray confirmed fact cannot carry the rest. */
  const settles = (ids: string[]) => ids.length > 0 && ids.every((id) => strong.has(id));
  return { keep, strong, item, mcp, settles };
}

/** Applies the product's rules to the Writer's overview of an app. */
export function applyOverviewRules(draft: OverviewDraft, claims: Claim[]): OverviewDraft {
  const { keep, item, mcp, settles } = tools(claims);
  const cell = (c: Cell): Cell => {
    const ids = keep(c.claimIds);
    if (c.verdict !== "unknown" && settles(ids)) return { ...c, claimIds: ids };
    return { verdict: "unknown", why: c.verdict === "unknown" ? c.why : "The provider's own pages did not confirm this.", claimIds: ids };
  };
  const actions = draft.actions
    .map((a) => ({ ...a, claimIds: keep(a.claimIds), verdicts: { me: cell(a.verdicts.me), team: cell(a.verdicts.team), customers: cell(a.verdicts.customers) } }))
    .filter((a) => a.claimIds.length);
  const summaryClaimIds = keep(draft.summaryClaimIds);
  const known = actions.some((a) => Object.values(a.verdicts).some((v) => v.verdict !== "unknown"));
  const summaryOk = known && settles(summaryClaimIds);
  return {
    ...draft,
    summary: summaryOk ? draft.summary : plainSummary(actions),
    summaryClaimIds: summaryOk ? summaryClaimIds : [],
    accessType: known ? draft.accessType : "unknown",
    readyRoute: item(draft.readyRoute),
    ownApp: item(draft.ownApp),
    mcp: mcp(draft.mcp),
    actions,
    unsettled: draft.unsettled.map((u) => ({ ...u, claimIds: keep(u.claimIds) })),
  };
}

/** A summary made by code from the verdicts, for when the Writer's own is not backed up. */
export function plainSummary(actions: OverviewDraft["actions"]): string {
  const parts = (Object.keys(AUDIENCES) as Audience[]).flatMap((who) => {
    const seen = new Set(actions.map((a) => a.verdicts[who].verdict));
    if (!seen.size || (seen.size === 1 && seen.has("unknown"))) return [];
    return [`${AUDIENCES[who]}: ${seen.size === 1 ? VERDICTS[[...seen][0]!] : "depends on the action"}.`];
  });
  return parts.length ? parts.join(" ") : "We could not establish access rules from the provider's own pages.";
}

/** Applies the product's rules to the Writer's guide. */
export function applyRules(draft: Draft, claims: Claim[]): Draft {
  const { keep, strong, item, mcp, settles } = tools(claims);
  const gate = (g: Draft["gates"]["build"]) => {
    if (!g) return null;
    const ids = keep(g.claimIds);
    return ids.length ? { ...g, claimIds: ids } : null;
  };

  const verdictClaimIds = keep(draft.verdictClaimIds);
  const supported = settles(verdictClaimIds);
  const verdict = supported ? draft.verdict : "unknown";
  const nextAction = item(draft.blocked?.nextAction ?? null);

  // A contact must be quoted from a provider page and appear in the quote itself.
  const contact = item(draft.blocked?.contact ?? null);
  const contactOk =
    contact !== null &&
    contact.claimIds.every((id) => strong.has(id)) &&
    contact.claimIds.some((id) => claims.find((c) => c.id === id)!.quote.toLowerCase().includes(contact.text.toLowerCase()));

  return {
    ...draft,
    verdict,
    verdictClaimIds,
    verdictSentence:
      supported || draft.verdict === "unknown"
        ? draft.verdictSentence
        : "We could not establish this from the provider's own pages.",
    accessType: supported ? draft.accessType : "unknown",
    readyRoute: item(draft.readyRoute),
    ownApp: item(draft.ownApp),
    mcp: mcp(draft.mcp),
    gates: { build: gate(draft.gates.build), share: gate(draft.gates.share), scale: gate(draft.gates.scale) },
    before: draft.before.map(item).filter((i) => i !== null),
    scopes: draft.scopes.map((s) => ({ ...s, claimIds: keep(s.claimIds) })).filter((s) => s.claimIds.length),
    // Thin evidence means no steps, not plausible ones.
    steps:
      verdict === "unknown"
        ? []
        : draft.steps
            .map((s) => withReview(s, verdict, claims.filter((c) => verdictClaimIds.includes(c.id))))
            .map((s) => enforceOwner({ ...s, claimIds: keep(s.claimIds), needs: provenNeeds(s.needs, s.claimIds, claims) }))
            .filter((s) => s.claimIds.length),
    usersSee: item(draft.usersSee),
    unsettled: draft.unsettled.map((u) => ({ ...u, claimIds: keep(u.claimIds) })),
    blocked:
      draft.blocked && nextAction
        ? { nextAction, contact: contactOk ? contact : null, message: draft.blocked.message }
        : null,
  };
}
