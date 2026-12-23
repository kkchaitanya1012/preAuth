import { describe, expect, it } from "vitest";
import { applyOverviewRules, applyRules, combine, enforceOwner, itemLabel, provenNeeds } from "@/lib/rules";
import type { Cell, Claim, Draft, Label, OverviewDraft, Step } from "@/lib/schema";
import { workRange } from "@/lib/effort";
import { unknownDraft } from "@/lib/write";

const claim = (id: string, label: Label, quote = "some quoted words here"): Claim => ({ id, label, quote, field: "other", claim: "x", url: "https://acme.com/a" });
const step = (s: Partial<Step>): Step => ({ title: "Do it", detail: "d", owner: "agent", kind: "other", gate: "build", effort: "hours", needs: [], claimIds: ["c1"], ...s });
const draft = (d: Partial<Draft>): Draft => ({ ...unknownDraft({ name: "Acme", domain: "acme.com", tagline: null }), verdict: "easy", verdictSentence: "Go.", ...d });

describe("enforceOwner", () => {
  it.each([
    step({ kind: "otp" }), step({ kind: "payment" }), step({ title: "Submit for review" }), step({ title: "Accept the developer terms" }),
    step({ title: "Log in to the console" }), step({ title: "Apply for access", owner: "draft" }), step({ title: "Verify your business" }),
  ])("moves $title ($kind) to the person", (s) => expect(enforceOwner(s).owner).toBe("you"));
  it.each(["Build sign-in on localhost", "Write scope justification", "Create the client"])("leaves %s alone", (title) =>
    expect(enforceOwner(step({ title })).owner).toBe("agent"));
});

describe("applyRules", () => {
  it("turns a verdict without a sourced claim into Unknown with no steps", () => {
    for (const label of ["community", "unverified"] as const) {
      const out = applyRules(draft({ verdictClaimIds: ["c1"], steps: [step({})] }), [claim("c1", label)]);
      expect(out.verdict).toBe("unknown");
      expect(out.steps).toEqual([]);
    }
  });
  it("does not let one confirmed fact carry unconfirmed ones", () => {
    const out = applyRules(draft({ verdictClaimIds: ["c1", "c2"] }), [claim("c1", "sourced"), claim("c2", "unverified")]);
    expect(out.verdict).toBe("unknown");
  });
  it("drops steps and items that cite nothing real", () => {
    const out = applyRules(
      draft({ verdictClaimIds: ["c1"], steps: [step({}), step({ claimIds: ["c99"] })], before: [{ text: "x", claimIds: [] }] }),
      [claim("c1", "sourced")],
    );
    expect(out.verdict).toBe("easy");
    expect(out.steps).toHaveLength(1);
    expect(out.before).toEqual([]);
  });
  it("keeps a contact only when the provider's own quote contains it", () => {
    const blocked = (text: string) => ({ nextAction: { text: "Ask", claimIds: ["c1"] }, contact: { text, claimIds: ["c1"] }, message: "Hi" });
    const claims = [claim("c1", "sourced", "write to help@acme.com today")];
    expect(applyRules(draft({ verdictClaimIds: ["c1"], blocked: blocked("help@acme.com") }), claims).blocked?.contact?.text).toBe("help@acme.com");
    expect(applyRules(draft({ verdictClaimIds: ["c1"], blocked: blocked("me@evil.com") }), claims).blocked?.contact).toBeNull();
  });
});

describe("applyOverviewRules", () => {
  const cell = (verdict: Cell["verdict"], ...claimIds: string[]): Cell => ({ verdict, why: "Because.", claimIds });
  const overview = (verdicts: Record<"me" | "team" | "customers", Cell>, claimIds = ["c1"]): OverviewDraft => ({
    summary: "Easy for everyone.", summaryClaimIds: ["c1"], accessType: "console", readyRoute: null, ownApp: null, mcp: null, unsettled: [],
    actions: [{ name: "Read messages", detail: "d", claimIds, verdicts }],
  });
  const claims = [claim("c1", "sourced"), claim("c2", "unverified")];

  it("turns each unconfirmed verdict into Unknown and keeps confirmed ones", () => {
    const v = applyOverviewRules(overview({ me: cell("easy", "c1"), team: cell("easy", "c1", "c2"), customers: cell("blocked") }), claims).actions[0]!.verdicts;
    expect([v.me.verdict, v.team.verdict, v.customers.verdict]).toEqual(["easy", "unknown", "unknown"]);
  });
  it("replaces a summary that nothing backs up", () => {
    const d = overview({ me: cell("easy", "c1"), team: cell("unknown"), customers: cell("review", "c1") });
    const out = applyOverviewRules({ ...d, summaryClaimIds: ["c2"] }, claims);
    expect(out.summary).toBe("Only me: Easy. My customers: Review needed.");
    expect(out.summaryClaimIds).toEqual([]);
  });
  it("drops actions that cite nothing real", () => {
    const out = applyOverviewRules(overview({ me: cell("easy", "c1"), team: cell("easy", "c1"), customers: cell("easy", "c1") }, ["c99"]), claims);
    expect(out.actions).toEqual([]);
    expect(out.accessType).toBe("unknown");
    expect(out.summary).not.toContain("Easy");
  });
});

describe("combine", () => {
  const cell = (verdict: Cell["verdict"], ...claimIds: string[]): Cell => ({ verdict, why: verdict, claimIds });
  const act = (customers: Cell) => ({ verdicts: { me: cell("easy", "c9"), team: cell("unknown"), customers } });
  it("is as hard as the hardest settled action", () => {
    const set = [act(cell("easy", "c1")), act(cell("review", "c2")), act(cell("unknown")), act(cell("review", "c2", "c3"))];
    expect(combine(set, "customers")).toEqual({ verdict: "review", why: "review", claimIds: ["c2", "c3"] });
    expect(combine(set, "team")).toBeNull();
  });
});

describe("provenNeeds", () => {
  const cs = [claim("c1", "sourced", "A short video demo is required for new submissions."), claim("c2", "sourced", "Install the package first.")];
  it("keeps proof only when a cited source asks for it", () => {
    expect(provenNeeds(["video", "payment", "video"], ["c1"], cs)).toEqual(["video"]);
    expect(provenNeeds(["video"], ["c2"], cs)).toEqual([]);
  });
  it("marks the provider's review on the submission, citing the verdict's claim", () => {
    const claims = [claim("c1", "sourced", "Fill in the form on this page to send your app."), claim("c2", "sourced", "Every app is reviewed by our team before launch.")];
    const out = applyRules({ ...unknownDraft({ name: "X", domain: "x.com", tagline: null }), verdict: "review", verdictClaimIds: ["c2"], steps: [step({ kind: "submission" })] }, claims);
    expect(out.steps[0]).toMatchObject({ needs: ["manual_review"], claimIds: ["c1", "c2"], owner: "you" });
  });
  it("gives a step that needs a video to the person", () => expect(enforceOwner(step({ needs: ["video"] })).owner).toBe("you"));
});

describe("workRange", () => {
  it("adds sizes and leaves out waiting and open steps", () => {
    expect(workRange([step({ effort: "minutes" }), step({ effort: "hours" }), step({ effort: "days" }), step({ effort: "open" }), step({ effort: "days", kind: "wait" })])).toBe("1 to 4 working days");
    expect(workRange([step({ effort: "minutes" })])).toBe("5 to 30 minutes");
    expect(workRange([step({ effort: "minutes" }), step({ effort: "hours" })])).toBe("1 to 5 hours");
    expect(workRange([step({ effort: "open" })])).toBeNull();
  });
});

describe("itemLabel", () => {
  it("uses the weakest support, and Unverified when support is missing", () => {
    const cs = [claim("a", "sourced"), claim("b", "community")];
    expect(itemLabel(["a"], cs)).toBe("sourced");
    expect(itemLabel(["a", "b"], cs)).toBe("community");
    expect(itemLabel([], cs)).toBe("unverified");
    expect(itemLabel(["a", "zz"], cs)).toBe("unverified");
  });
});
