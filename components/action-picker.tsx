"use client";
import { useEffect, useRef, useState } from "react";
import { guideLink } from "@/lib/guide-link";
import { AUDIENCES, forAudience, namesOf, type Audience, type Cell, type Overview } from "@/lib/schema";
import { Evidence } from "./evidence";
import { LiveRun } from "./live-run";
import { VerdictMark } from "./marks";
import { useRun } from "./use-run";

const WHO = Object.keys(AUDIENCES) as Audience[];
const COLUMNS = "md:grid-cols-[minmax(0,1.2fr)_repeat(3,minmax(0,1fr))]";

/** The overview table is also the form: tick actions, choose one audience, get one plan. */
export function ActionPicker({ overview: o, before, after }: { overview: Overview; before: React.ReactNode; after: React.ReactNode }) {
  const { run, start, stop } = useRun();
  const [picked, setPicked] = useState<string[]>([]);
  const [who, setWho] = useState<Audience>("customers");
  const heading = useRef<HTMLHeadingElement>(null);
  const running = run !== null;
  useEffect(() => {
    if (running) {
      scrollTo(0, 0);
      heading.current?.focus();
    }
  }, [running]);

  // A rule about the whole app gives every action the same answer. Say it once, above the column.
  const shared = Object.fromEntries(WHO.map((w) => [w, sameForAll(o.actions.map((a) => a.verdicts[w]))])) as Record<Audience, Cell | null>;
  const chosen = o.actions.filter((a) => picked.includes(a.id));
  const note = `${namesOf(chosen)}, ${forAudience(who)}`;
  const begin = () => void start({ guide: guideLink(o.slug, picked, who) });

  if (run)
    return (
      <main className="mx-auto max-w-[1200px] px-5 pt-8 pb-24 md:px-8">
        <LiveRun
          heading={heading}
          app={o.app}
          note={note}
          title={{ running: "Writing your steps", waiting: "Someone is already writing these steps", failed: "No steps this time" }}
          run={run}
          onStop={stop}
          stopLabel="Back to the actions"
          onRetry={begin}
        />
      </main>
    );

  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  const all = picked.length === o.actions.length;
  const column = (w: Audience) => (w === who ? "bg-platform" : "");
  return (
    <main className="mx-auto max-w-[1200px] px-5 pt-6 pb-24 md:px-8">
      {before}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (picked.length) begin();
        }}
      >
        <fieldset className={`mt-8 grid gap-y-1 border-b border-hairline ${COLUMNS}`}>
          <legend className="sr-only">Who will connect their account?</legend>
          <div className="self-end pb-3 md:pb-4">
            <button type="button" onClick={() => setPicked(all ? [] : o.actions.map((a) => a.id))} className="link min-h-8 text-label">
              {all ? "Clear all" : "Select all actions"}
            </button>
          </div>
          {WHO.map((w) => (
            <div key={w} className={`rounded-control px-4 pb-3 md:rounded-b-none ${column(w)}`}>
              <label className="flex min-h-12 items-center gap-2.5 pt-1 font-semibold">
                <input type="radio" name="who" checked={who === w} onChange={() => setWho(w)} className="radio" />
                {AUDIENCES[w]}
              </label>
              {shared[w] && (
                <>
                  <p className="text-label text-muted">{shared[w].why}</p>
                  {shared[w].claimIds.length > 0 && <Evidence ids={shared[w].claimIds} claims={o.claims} />}
                </>
              )}
            </div>
          ))}
        </fieldset>
        <ul>
          {o.actions.map((a) => (
            <li key={a.id} className={`grid border-b border-hairline max-md:py-4 ${COLUMNS}`}>
              <div className="md:py-5 md:pr-6">
                <h3>
                  <label className="-my-1.5 flex items-start gap-3 py-1.5 text-title font-semibold">
                    <input type="checkbox" checked={picked.includes(a.id)} onChange={() => toggle(a.id)} className="tick mt-px" />
                    {a.name}
                  </label>
                </h3>
                <div className="pl-8">
                  <p className="mt-0.5 max-w-[60ch] text-label text-muted">{a.detail}</p>
                  <Evidence ids={a.claimIds} claims={o.claims} />
                </div>
              </div>
              {WHO.map((w) => {
                const cell = a.verdicts[w];
                return (
                  <div key={w} className={`px-4 py-2 max-md:rounded-control md:py-5 ${column(w)}`}>
                    <p className="flex items-center justify-between gap-4 md:mt-0.5">
                      <span className="text-label md:sr-only">{AUDIENCES[w]}</span>
                      <VerdictMark verdict={cell.verdict} />
                    </p>
                    {!shared[w] && (
                      <>
                        <p className="mt-0.5 text-label text-muted">{cell.why}</p>
                        {cell.claimIds.length > 0 && <Evidence ids={cell.claimIds} claims={o.claims} />}
                      </>
                    )}
                  </div>
                );
              })}
            </li>
          ))}
        </ul>
        <div className={`${chosen.length ? "sticky bottom-0 z-10" : ""} flex flex-wrap items-center justify-between gap-x-8 gap-y-3 border-b border-hairline bg-ground py-4`}>
          <p aria-live="polite" className="min-w-0 flex-1 basis-60 text-label">
            {chosen.length ? <span className="font-semibold">{note}</span> : <span className="text-muted">Tick at least one action to get its steps.</span>}
          </p>
          <button className="btn btn-primary" disabled={!picked.length}>
            Write the steps
          </button>
        </div>
      </form>
      {after}
    </main>
  );
}

export function sameForAll(cells: Cell[]): Cell | null {
  const [first] = cells;
  if (!first || cells.length < 2) return null;
  const key = (c: Cell) => JSON.stringify([c.verdict, c.why, [...c.claimIds].sort()]);
  return cells.every((c) => key(c) === key(first)) ? first : null;
}
