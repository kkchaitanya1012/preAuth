"use client";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { hrefOf } from "@/lib/guide-link";
import { forAudience, type App, type Audience, type Verdict } from "@/lib/schema";
import { AppName } from "./guide-parts";
import { LiveRun } from "./live-run";
import { VerdictMark } from "./marks";
import { useRun } from "./use-run";

type Props = {
  slug: string;
  app: App;
  actions: string;
  audience: Audience;
  verdict: Verdict;
  why: string;
  live: boolean;
  /** The evidence is rendered on the server. */
  children: React.ReactNode;
};

/** The overview already answers the question. Steps cost money to write, so a person must ask for them. */
export function GuideStarter(p: Props) {
  const { run, start, stop } = useRun();
  const heading = useRef<HTMLHeadingElement>(null);
  const running = run !== null;
  const before = useRef(running);
  useEffect(() => {
    if (before.current !== running) heading.current?.focus();
    before.current = running;
  }, [running]);

  const note = `${p.actions}, ${forAudience(p.audience)}`;
  const unknown = p.verdict === "unknown";
  const begin = () => void start({ guide: p.slug });
  return (
    <main className="mx-auto max-w-[1200px] px-5 pt-6 pb-24 md:px-8">
      <p className="mb-6 text-label">
        <Link href={hrefOf(p.app.domain)} prefetch={false} className="link">
          All actions in {p.app.name}
        </Link>
      </p>
      {run ? (
        <LiveRun
          heading={heading}
          app={p.app}
          note={note}
          title={{ running: "Writing your steps", waiting: "Someone is already writing these steps", failed: "No steps this time" }}
          run={run}
          onStop={stop}
          stopLabel="Back"
          onRetry={begin}
        />
      ) : (
        <>
          <AppName app={p.app} note={note} />
          <h1 ref={heading} tabIndex={-1} className="mt-8">
            <VerdictMark verdict={p.verdict} large />
          </h1>
          <p className="mt-3 max-w-[46ch] text-heading">{p.why}</p>
          {p.children}
          <div className="mt-8 border-t border-hairline pt-6">
            <p className="max-w-[60ch] text-muted">
              {!p.live
                ? "Live runs are switched off right now, so the steps for this one cannot be written yet."
                : unknown
                  ? "The first check did not settle this. A closer look searches again for this choice only, and usually takes a minute or two."
                  : "The steps for this one have not been written yet. They show what your agent does alone, where you must step in, how long it takes, and where a video or a manual check is needed. Writing them usually takes under a minute."}
            </p>
            {p.live && (
              <button type="button" onClick={begin} className="btn btn-primary mt-5">
                {unknown ? "Look closer" : "Write the steps"}
              </button>
            )}
          </div>
        </>
      )}
    </main>
  );
}
