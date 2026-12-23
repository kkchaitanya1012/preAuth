import type { Overview } from "@/lib/schema";
import { ActionPicker } from "./action-picker";
import { Evidence } from "./evidence";
import { AccessRoute, AppName, OpenPointsAndSources, ShareAndStatus } from "./guide-parts";
import { SavedGuides, type SavedGuide } from "./saved-guides";

export function OverviewView({ overview: o, saved }: { overview: Overview; saved: SavedGuide[] }) {
  const head = (
    <>
      <AppName app={o.app} />
      <h1 className="mt-8 max-w-[40ch] text-heading font-semibold md:text-[1.75rem] md:leading-tight">{o.summary}</h1>
      {o.summaryClaimIds.length > 0 && <Evidence ids={o.summaryClaimIds} claims={o.claims} />}
      <ShareAndStatus doc={o} />
      {saved.length > 0 && (
        <section className="mt-12">
          <h2 className="text-heading font-semibold">Steps already written</h2>
          <SavedGuides guides={saved} />
        </section>
      )}
    </>
  );
  const tail = (
    <>
      <AccessRoute doc={o} routeClaimIds={o.summaryClaimIds} />
      <OpenPointsAndSources doc={o} />
    </>
  );
  if (!o.actions.length)
    return (
      <main className="mx-auto max-w-[1200px] px-5 pt-6 pb-24 md:px-8">
        {head}
        <h2 className="mt-14 text-heading font-semibold">Choose what your agent will do</h2>
        <p className="mt-3 max-w-[60ch] text-muted">The sources did not show what an agent can do here. The open points below are the place to start.</p>
        {tail}
      </main>
    );
  return (
    <ActionPicker
      overview={o}
      before={
        <>
          {head}
          <h2 className="mt-14 text-heading font-semibold">Choose what your agent will do</h2>
          <p className="mt-2 max-w-[68ch] text-muted">
            Tick one or more actions and choose who will connect. You get one plan that shows what your agent does alone, where you must step in, how long it takes, and
            where a video or a manual check is needed.
          </p>
        </>
      }
      after={tail}
    />
  );
}
