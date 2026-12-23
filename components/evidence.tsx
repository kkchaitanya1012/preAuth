import { ArrowUpRight, CaretDown } from "@phosphor-icons/react/dist/ssr";
import { itemLabel } from "@/lib/rules";
import type { Claim, Label } from "@/lib/schema";
import { EvidenceMark } from "./marks";

/** The badge says how a statement is known. Opening it shows the quote and where it is. */
export function Evidence({ ids, claims, heading }: { ids: string[]; claims: Claim[]; heading?: Label | "disagree" }) {
  const cited = ids.map((id) => claims.find((c) => c.id === id)).filter((c) => c !== undefined);
  return (
    <details className="group mt-1.5 text-label text-muted">
      <summary className="-mx-1.5 inline-flex min-h-7 items-center gap-1.5 rounded-badge px-1.5 hover-row">
        {heading === "disagree" ? `${cited.length} ${cited.length === 1 ? "source" : "sources"}` : <EvidenceMark label={itemLabel(ids, claims)} />}
        <CaretDown aria-hidden weight="bold" className="size-3 group-open:rotate-180" />
        <span className="sr-only">Show evidence</span>
      </summary>
      <ul className="mt-2 mb-3 grid gap-3">
        {cited.map((c) => (
          <li key={c.id} className="max-w-[68ch]">
            <ClaimSource claim={c} />
          </li>
        ))}
      </ul>
    </details>
  );
}

export function ClaimSource({ claim }: { claim: Claim }) {
  const url = new URL(claim.url);
  return (
    <>
      <p className="text-signal">{claim.claim}</p>
      <blockquote className="mt-0.5 [overflow-wrap:anywhere]">“{claim.quote}”</blockquote>
      <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
        <EvidenceMark label={claim.label} />
        <a href={url.href} target="_blank" rel="noopener noreferrer nofollow ugc" className="link inline-flex items-center gap-1 text-signal [overflow-wrap:anywhere]">
          {url.hostname}
          <ArrowUpRight aria-hidden weight="bold" className="size-3 shrink-0" />
          <span className="sr-only">(opens in a new tab)</span>
        </a>
        {claim.date && <span>{claim.date}</span>}
      </p>
      {claim.note && <p className="mt-0.5">{claim.note}</p>}
    </>
  );
}
