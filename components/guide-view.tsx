import Link from "next/link";
import { hrefOf } from "@/lib/guide-link";
import { EFFORTS, forAudience, namesOf, NEEDS, OWNERS, type Claim, type Gate, type Guide, type Step } from "@/lib/schema";
import { Evidence } from "./evidence";
import { AccessRoute, AppName, OpenPointsAndSources, Section, ShareAndStatus } from "./guide-parts";
import { VerdictMark } from "./marks";
import { ProcessCanvas } from "./process-canvas";
import { WhatToExpect } from "./what-to-expect";

export function GuideView({ guide: g }: { guide: Guide }) {
  return (
    <main className="mx-auto max-w-[1200px] px-5 pt-6 pb-24 md:px-8">
      <p className="mb-6 text-label">
        <Link href={hrefOf(g.app.domain)} prefetch={false} className="link">
          All actions in {g.app.name}
        </Link>
      </p>
      <section className="grid gap-x-16 gap-y-10 lg:grid-cols-[minmax(0,1fr)_400px]">
        <div>
          <AppName app={g.app} note={`${namesOf(g.actions)}, ${forAudience(g.audience)}`} />
          <h1 className="mt-8">
            <VerdictMark verdict={g.verdict} large />
          </h1>
          <p className="mt-3 max-w-[46ch] text-heading">{g.verdictSentence}</p>
          {g.verdictClaimIds.length > 0 && <Evidence ids={g.verdictClaimIds} claims={g.claims} />}
          {new Set(g.actions.map((a) => a.verdict)).size > 1 && (
            <ul className="mt-5 grid max-w-[460px] gap-1.5">
              {g.actions.map((a) => (
                <li key={a.id} className="flex items-center justify-between gap-4">
                  {a.name} <VerdictMark verdict={a.verdict} />
                </li>
              ))}
            </ul>
          )}
          <ShareAndStatus doc={g} />
          {g.steps.length > 0 && <WhatToExpect guide={g} />}
        </div>
        <Gates guide={g} />
      </section>

      <Section title="Who does what" id="steps">
        {g.steps.length ? (
          <>
            <ProcessCanvas steps={g.steps} blocked={g.verdict === "blocked"} />
            <StepList steps={g.steps} claims={g.claims} />
          </>
        ) : (
          <p className="max-w-[60ch] text-muted">
            {g.verdict === "unknown"
              ? "The sources were too thin to give steps you could rely on. The open points below are the place to start."
              : "No steps could be tied to a source."}
          </p>
        )}
      </Section>

      <AccessRoute doc={g} routeClaimIds={g.verdictClaimIds} />

      {g.before.length > 0 && (
        <Section title="Before you start">
          <ul className="grid gap-x-12 gap-y-5 md:grid-cols-2">
            {g.before.map((b, i) => (
              <li key={i}>
                <p className="max-w-[60ch]">{b.text}</p>
                <Evidence ids={b.claimIds} claims={g.claims} />
              </li>
            ))}
          </ul>
        </Section>
      )}

      {g.scopes.length > 0 && (
        <Section title="Scopes">
          <dl className="grid gap-5">
            {g.scopes.map((s, i) => (
              <div key={i} className="grid gap-x-8 gap-y-1 md:grid-cols-[220px_minmax(0,1fr)]">
                <dt className="font-mono text-label [overflow-wrap:anywhere]">{s.name}</dt>
                <dd>
                  <p className="max-w-[66ch]">{s.text}</p>
                  <p className="text-label text-muted">
                    {s.review === "yes" ? "Triggers a review" : s.review === "no" ? "No review for this scope" : "Review for this scope not established"}
                  </p>
                  <Evidence ids={s.claimIds} claims={g.claims} />
                </dd>
              </div>
            ))}
          </dl>
        </Section>
      )}

      {g.usersSee && (
        <Section title="What your users will see">
          <p className="max-w-[66ch]">{g.usersSee.text}</p>
          <Evidence ids={g.usersSee.claimIds} claims={g.claims} />
        </Section>
      )}

      {g.blocked && (
        <Section title="What to do while blocked">
          <p className="max-w-[66ch]">{g.blocked.nextAction.text}</p>
          <Evidence ids={g.blocked.nextAction.claimIds} claims={g.claims} />
          {g.blocked.contact && (
            <div className="mt-4">
              <p>
                Contact: <span className="font-mono text-label">{g.blocked.contact.text}</span>
              </p>
              <Evidence ids={g.blocked.contact.claimIds} claims={g.claims} />
            </div>
          )}
          {g.blocked.message && (
            <div className="mt-5 max-w-[68ch] rounded-panel bg-platform p-5">
              <h3 className="text-title font-semibold">Draft message</h3>
              <p className="mt-2 whitespace-pre-wrap">{g.blocked.message}</p>
              <p className="mt-3 text-label text-muted">Read it and send it yourself. Nothing is sent from here.</p>
            </div>
          )}
        </Section>
      )}

      <OpenPointsAndSources doc={g} />
    </main>
  );
}

const GATES = [
  ["build", "Build", "works for you"],
  ["share", "Share", "others can connect"],
  ["scale", "Scale", "holds up under use"],
] as const;

function Gates({ guide: g }: { guide: Guide }) {
  return (
    <section aria-labelledby="gates" className="self-start">
      <h2 id="gates" className="text-title font-semibold">
        Time to each gate
      </h2>
      <ol className="mt-4">
        {GATES.map(([key, name, meaning], i) => {
          const gate: Gate | null = g.gates[key];
          return (
            <li key={key} className={i ? "mt-4 border-t border-hairline pt-4" : ""}>
              <p>
                <span className="font-semibold">{name}</span> <span className="text-label text-muted">{meaning}</span>
              </p>
              <p className="mt-0.5 text-label">{gate?.summary ?? "Not established from the sources."}</p>
              {gate && (
                <>
                  <dl className="mt-2 grid grid-cols-[1fr_1.4fr] gap-x-6 text-label tabular-nums">
                    <dt className="text-muted">Hands-on</dt>
                    <dt className="text-muted">Waiting</dt>
                    <dd>{gate.handsOn ?? "Not stated"}</dd>
                    <dd>{gate.waiting ?? "Not stated"}</dd>
                  </dl>
                  <Evidence ids={gate.claimIds} claims={g.claims} />
                </>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function StepList({ steps, claims }: { steps: Step[]; claims: Claim[] }) {
  return (
    <ol className="mt-0 md:mt-10">
      {steps.map((s, i) => {
        const next = steps[i + 1];
        return (
          <li key={i} id={`step-${i + 1}`} className="grid grid-cols-[20px_minmax(0,1fr)] gap-x-4 md:gap-x-5">
            <div aria-hidden className="flex flex-col items-center">
              <span className={`mt-[3px] size-5 shrink-0 rounded-full border-4 ${s.owner === "you" ? "border-signal" : "border-agent"}`} />
              {next && <span className={`track track-${next.owner} -mb-[3px] grow`} />}
            </div>
            <div className={next ? "pb-8" : ""}>
              <div className="grid gap-x-8 md:grid-cols-[minmax(0,1fr)_220px]">
                <h3 className="text-title font-semibold">{s.title}</h3>
                <p className={`text-label md:pt-0.5 ${s.owner === "you" ? "font-semibold text-signal" : "text-muted"}`}>
                  <span className="sr-only">Done by: </span>
                  {OWNERS[s.owner]}
                </p>
              </div>
              <p className="text-label text-muted">
                {s.kind === "wait" ? "Waiting" : EFFORTS[s.effort]}
                {s.needs.length > 0 && <span className="font-semibold text-signal">. Needs: {s.needs.map((n) => NEEDS[n].toLowerCase()).join(", ")}</span>}
              </p>
              <p className="mt-1 max-w-[66ch] text-muted">{s.detail}</p>
              <Evidence ids={s.claimIds} claims={claims} />
            </div>
          </li>
        );
      })}
    </ol>
  );
}
