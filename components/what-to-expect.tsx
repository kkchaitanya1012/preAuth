import { expectations, type StepRef } from "@/lib/effort";
import { NEEDS, type Guide } from "@/lib/schema";
import { Evidence } from "./evidence";
import { EvidenceMark } from "./marks";

const count = (n: number, one: string) => `${n} ${n === 1 ? one : `${one}s`}`;

/** The plan in one look: who acts, how long, and what proof is asked for. Each line links to its step. */
export function WhatToExpect({ guide: g }: { guide: Guide }) {
  const x = expectations(g);
  const agent = [x.agent && `does ${count(x.agent, "step")} alone`, x.draft && `drafts ${count(x.draft, "step")} for you to approve`].filter(Boolean);
  return (
    <section aria-labelledby="expect" className="mt-10 max-w-[640px]">
      <h2 id="expect" className="text-title font-semibold">
        What to expect
      </h2>
      <dl className="mt-3 grid gap-y-4 sm:grid-cols-[150px_minmax(0,1fr)] sm:gap-x-6">
        <Line term="Your agent">{agent.length ? `It ${agent.join(" and ")}.` : "No step can be handed to it."}</Line>
        <Line term="You step in">{x.you.length ? <Refs refs={x.you} /> : "Only to approve what the agent drafts."}</Line>
        <Line term="Hands-on time">
          {x.work ? <span className="first-letter:uppercase">{x.work}</span> : "Not estimated"}
          {x.work && (
            <span className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-label text-muted">
              <EvidenceMark label="unverified" /> Our estimate, with a coding agent
            </span>
          )}
          {x.noFixedTime.length > 0 && (
            <span className="mt-1 block text-label text-muted">
              Not counted, no fixed time: <Refs refs={x.noFixedTime} />
            </span>
          )}
        </Line>
        <Line term="Waiting on others">
          {x.waiting.length
            ? x.waiting.map((w, i) => (
                <div key={i}>
                  {w.waiting}
                  <Evidence ids={w.claimIds} claims={g.claims} />
                </div>
              ))
            : "No waiting time was found in the sources."}
        </Line>
        <Line term="Proof and checks">
          {x.needs.length ? (
            <ul className="grid gap-1">
              {x.needs.map(([need, refs]) => (
                <li key={need}>
                  <span className="font-semibold">{NEEDS[need]}:</span> <Refs refs={refs} />
                </li>
              ))}
            </ul>
          ) : (
            "The sources ask for no video or manual check."
          )}
        </Line>
      </dl>
      <a href="#steps" className="btn btn-primary mt-6">
        See the steps
      </a>
    </section>
  );
}

function Line({ term, children }: { term: string; children: React.ReactNode }) {
  return (
    <div className="contents">
      <dt className="text-muted max-sm:-mb-4">{term}</dt>
      <dd>{children}</dd>
    </div>
  );
}

function Refs({ refs }: { refs: StepRef[] }) {
  return refs.map((r, i) => (
    <span key={r.n}>
      {i > 0 && ", "}
      <a href={`#step-${r.n}`} className="link">
        {r.title}
      </a>
    </span>
  ));
}
