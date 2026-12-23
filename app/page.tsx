import type { Metadata } from "next";
import { Evidence } from "@/components/evidence";
import { Finder } from "@/components/finder";
import { GuideStarter } from "@/components/guide-starter";
import { GuideView } from "@/components/guide-view";
import { MissingGuide } from "@/components/missing-guide";
import { OverviewView } from "@/components/overview-view";
import { liveRunsReady } from "@/lib/env";
import { forAudience, namesOf, VERDICTS, type AppAction, type Audience, type Doc, type Overview } from "@/lib/schema";
import { combine } from "@/lib/rules";
import { parseSlug } from "@/lib/slug";
import { getDoc, getOverview, savedApps, savedGuides, type ListedGuide } from "@/lib/store";

export const dynamic = "force-dynamic";

type Props = { searchParams: Promise<{ guide?: string | string[] }> };
type Loaded =
  | { at: "search" }
  | { at: "doc"; doc: Doc }
  | { at: "unwritten"; slug: string; overview: Overview; actions: AppAction[]; audience: Audience }
  | { at: "missing"; failed: boolean };

const asLink = (g: ListedGuide) => ({ slug: g.slug, label: `${namesOf(g.actions)}, ${forAudience(g.audience)}`, verdict: g.verdict });

async function load(props: Props): Promise<Loaded> {
  const { guide: slug } = await props.searchParams;
  if (typeof slug !== "string") return { at: "search" };
  const parsed = parseSlug(slug);
  if (!parsed) return { at: "missing", failed: false };
  try {
    const doc = await getDoc(slug);
    if (doc) return { at: "doc", doc };
    const overview = parsed.guide && (await getOverview(parsed.domain));
    const actions = overview ? overview.actions.filter((a) => parsed.guide?.actions.includes(a.id)) : [];
    if (overview && parsed.guide && actions.length === parsed.guide.actions.length) return { at: "unwritten", slug, overview, actions, audience: parsed.guide.audience };
    return { at: "missing", failed: false };
  } catch {
    return { at: "missing", failed: true };
  }
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const page = await load(props);
  // The home page lists unreviewed pages and says so. Search engines would drop that warning, so they stay out.
  const hidden = { index: false, follow: false };
  if (page.at === "search") return {};
  if (page.at === "missing") return { title: "Guide not found", robots: hidden };
  if (page.at === "unwritten")
    return { title: `${page.overview.app.name}: ${namesOf(page.actions)}, ${forAudience(page.audience)}`, robots: hidden };
  const { doc } = page;
  const robots = doc.reviewed ? undefined : hidden;
  return doc.kind === "overview"
    ? { title: `${doc.app.name}: access overview`, description: doc.summary, robots }
    : { title: `${doc.app.name}: ${VERDICTS[doc.verdict]}`, description: doc.verdictSentence, robots };
}

export default async function Page(props: Props) {
  const page = await load(props);
  if (page.at === "doc") return page.doc.kind === "overview" ? <OverviewView overview={page.doc} saved={(await savedGuides(page.doc.app.domain)).map(asLink)} /> : <GuideView guide={page.doc} />;
  if (page.at === "missing") return <MissingGuide failed={page.failed} />;
  if (page.at === "unwritten") {
    const { overview: o, actions, audience } = page;
    const cell = combine(actions, audience) ?? actions[0]!.verdicts[audience];
    return (
      <GuideStarter
        key={page.slug}
        slug={page.slug}
        app={o.app}
        actions={namesOf(actions)}
        audience={audience}
        verdict={cell.verdict}
        why={cell.why}
        live={liveRunsReady()}
      >
        {cell.claimIds.length > 0 && <Evidence ids={cell.claimIds} claims={o.claims} />}
      </GuideStarter>
    );
  }
  const saved = (await savedApps()).map((o) => ({
    slug: o.slug,
    name: o.app.name,
    domain: o.app.domain,
    summary: o.summary,
    reviewed: o.reviewed,
    guides: o.guides.map(asLink),
  }));
  return <Finder saved={saved} live={liveRunsReady()} />;
}
