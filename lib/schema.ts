import { z } from "zod";

export const AUDIENCES = {
  me: "Only me",
  team: "My own company",
  customers: "My customers",
} as const;

export const audienceSchema = z.enum(["me", "team", "customers"]);
export type Audience = z.infer<typeof audienceSchema>;

export const verdictSchema = z.enum(["easy", "review", "blocked", "unknown"]);
export type Verdict = z.infer<typeof verdictSchema>;
/** Reads well after an action: "Read messages, for my customers". */
export const namesOf = (actions: { name: string }[]) => new Intl.ListFormat("en-GB").format(actions.map((a) => a.name));
export const forAudience = (a: Audience) => (a === "me" ? "only for me" : `for ${AUDIENCES[a].toLowerCase()}`);

export const VERDICTS: Record<Verdict, string> = {
  easy: "Easy",
  review: "Review needed",
  blocked: "Blocked",
  unknown: "Unknown",
};

export const labelSchema = z.enum(["tested", "sourced", "community", "unverified"]);
export type Label = z.infer<typeof labelSchema>;
export const LABELS: Record<Label, string> = {
  tested: "Tested",
  sourced: "Sourced",
  community: "Community report",
  unverified: "Unverified",
};

export const ownerSchema = z.enum(["agent", "draft", "you"]);
export type Owner = z.infer<typeof ownerSchema>;
export const OWNERS: Record<Owner, string> = {
  agent: "Agent",
  draft: "Agent drafts, you approve",
  you: "Only you",
};

export const accessTypeSchema = z.enum(["console", "mcp_auto", "mcp_registered", "partners", "none", "unknown"]);
export type AccessType = z.infer<typeof accessTypeSchema>;
export const ACCESS_TYPES: Record<AccessType, string> = {
  console: "Register an app in a console",
  mcp_auto: "MCP with automatic client registration",
  mcp_registered: "MCP with a registered app",
  partners: "Approved clients or partners only",
  none: "No third-party OAuth",
  unknown: "Not established",
};

/** Step kinds that code always assigns to "Only you". */
export const PERSON_ONLY_KINDS = ["login", "otp", "payment", "legal", "verification", "submission"] as const;
export const stepKindSchema = z.enum(["research", "configure", "write", "build", "test", "wait", "other", ...PERSON_ONLY_KINDS]);
export type StepKind = z.infer<typeof stepKindSchema>;

/** Rough size of a step. Always shown as our estimate. */
export const effortSchema = z.enum(["minutes", "hours", "days", "open"]);
export type Effort = z.infer<typeof effortSchema>;
export const EFFORTS: Record<Effort, string> = {
  minutes: "Under 30 minutes",
  hours: "1 to 4 hours",
  days: "1 to 3 working days",
  open: "No fixed time",
};

/** Proof or checks a provider asks for. Code keeps one only when a cited claim mentions it. */
export const needSchema = z.enum(["video", "screenshots", "test_account", "manual_review", "identity", "documents", "privacy_policy", "security", "payment"]);
export type Need = z.infer<typeof needSchema>;
export const NEEDS: Record<Need, string> = {
  video: "Video",
  screenshots: "Screenshots",
  test_account: "Test access for the reviewer",
  manual_review: "Manual review by the provider",
  identity: "Identity or business check",
  documents: "Company documents",
  privacy_policy: "Privacy policy or terms page",
  security: "Security assessment",
  payment: "Payment",
};

const text = (max: number) => z.string().trim().min(1).max(max);
const claimIds = z.array(z.string().max(12)).max(12);

/** What the Researcher returns. It has no label: only verify.ts can add one. */
export const rawClaimSchema = z.object({
  field: z.enum(["capability", "registration", "requirements", "scopes", "submission", "timing", "limits", "mcp", "ready_route", "contact", "user_experience", "other"]),
  claim: text(400),
  url: z.string().max(2000),
  quote: text(600),
});
export type RawClaim = z.infer<typeof rawClaimSchema>;

export const claimSchema = rawClaimSchema.extend({
  id: z.string().max(12),
  url: z.url({ protocol: /^https?$/ }).max(2000),
  label: labelSchema,
  note: z.string().max(300).optional(),
  date: z.string().max(40).optional(),
});
export type Claim = z.infer<typeof claimSchema>;

export const itemSchema = z.object({ text: text(600), claimIds });
export type Item = z.infer<typeof itemSchema>;

export const gateSchema = z.object({
  summary: text(300),
  handsOn: z.string().trim().max(60).nullable(),
  waiting: z.string().trim().max(60).nullable(),
  claimIds,
});
export type Gate = z.infer<typeof gateSchema>;

export const stepSchema = z.object({
  title: text(60),
  detail: text(600),
  owner: ownerSchema,
  kind: stepKindSchema,
  gate: z.enum(["build", "share", "scale"]),
  effort: effortSchema,
  needs: z.array(needSchema).max(5),
  claimIds,
});
export type Step = z.infer<typeof stepSchema>;

/** What the Writer returns, before code applies its rules. */
export const draftSchema = z.object({
  verdict: verdictSchema,
  verdictSentence: text(260),
  verdictClaimIds: claimIds,
  accessType: accessTypeSchema,
  readyRoute: itemSchema.nullable(),
  ownApp: itemSchema.nullable(),
  mcp: z
    .object({
      url: itemSchema.nullable(),
      whoMayConnect: itemSchema.nullable(),
      registration: itemSchema.nullable(),
      tools: itemSchema.nullable(),
      tokenLifetime: itemSchema.nullable(),
      fallback: itemSchema.nullable(),
    })
    .nullable(),
  gates: z.object({ build: gateSchema.nullable(), share: gateSchema.nullable(), scale: gateSchema.nullable() }),
  before: z.array(itemSchema).max(12),
  scopes: z.array(z.object({ name: text(160), review: z.enum(["yes", "no", "unknown"]), text: text(400), claimIds })).max(16),
  steps: z.array(stepSchema).max(16),
  usersSee: itemSchema.nullable(),
  blocked: z.object({ nextAction: itemSchema, contact: itemSchema.nullable(), message: z.string().trim().max(1500).nullable() }).nullable(),
  /** Open points. Claim ids are optional here: they show the sources that disagree. */
  unsettled: z.array(itemSchema).max(16),
});
export type Draft = z.infer<typeof draftSchema>;

export const appSchema = z.object({
  name: text(80),
  domain: z.string().min(3).max(253),
  tagline: z.string().trim().max(160).nullable(),
});
export type App = z.infer<typeof appSchema>;

/** One verdict for one action and one audience. */
export const cellSchema = z.object({ verdict: verdictSchema, why: text(220), claimIds });
export type Cell = z.infer<typeof cellSchema>;

/** What the Writer returns for a whole app. Action ids are made in code from the names. */
export const overviewDraftSchema = z.object({
  summary: text(200),
  summaryClaimIds: claimIds,
  accessType: accessTypeSchema,
  readyRoute: draftSchema.shape.readyRoute,
  ownApp: draftSchema.shape.ownApp,
  mcp: draftSchema.shape.mcp,
  actions: z
    .array(z.object({ name: text(40), detail: text(200), claimIds, verdicts: z.object({ me: cellSchema, team: cellSchema, customers: cellSchema }) }))
    .max(8),
  unsettled: draftSchema.shape.unsettled,
});
export type OverviewDraft = z.infer<typeof overviewDraftSchema>;

export const actionIdSchema = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(40);

/** Eight action ids, a domain and an audience. */
export const SLUG_MAX = 600;

const docBase = {
  version: z.literal(2),
  slug: z.string().max(SLUG_MAX),
  app: appSchema,
  reviewed: z.boolean(),
  checkedAt: z.iso.date(),
  claims: z.array(claimSchema).max(120),
};

/** The whole app: what an agent can do, and how hard each thing is for each audience. */
export const overviewSchema = overviewDraftSchema.extend({
  ...docBase,
  kind: z.literal("overview"),
  actions: z.array(overviewDraftSchema.shape.actions.element.extend({ id: actionIdSchema })).max(8),
});
export type Overview = z.infer<typeof overviewSchema>;
export type AppAction = Overview["actions"][number];

/** One plan for one or more actions and one audience. */
export const guideSchema = draftSchema.extend({
  ...docBase,
  kind: z.literal("guide"),
  /** Each action keeps its own verdict. The guide's verdict is the hardest settled one. */
  actions: z.array(z.object({ id: actionIdSchema, name: text(40), verdict: verdictSchema })).min(1).max(8),
  audience: audienceSchema,
});
export type Guide = z.infer<typeof guideSchema>;

export const docSchema = z.discriminatedUnion("kind", [overviewSchema, guideSchema]);
export type Doc = z.infer<typeof docSchema>;

export const matchSchema = appSchema.extend({ token: z.string().max(3000) });
export type Match = z.infer<typeof matchSchema>;

export const STAGES = {
  classify: "Find the access type",
  research: "Read the sources",
  verify: "Check every quote",
  write: "Write it up",
  save: "Save the link",
} as const;
export type Stage = keyof typeof STAGES;

export type RunEvent =
  | { type: "plan"; stages: Stage[] }
  | { type: "stage"; stage: Stage }
  | { type: "source"; url: string; title: string }
  | { type: "count"; found: number; checked: number }
  | { type: "done"; slug: string }
  | { type: "error"; message: string };
