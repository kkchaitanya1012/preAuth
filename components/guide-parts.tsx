import Link from "next/link";
import { ACCESS_TYPES, type Claim, type Doc, type Item } from "@/lib/schema";
import { AppLogo } from "./app-logo";
import { CopyLink } from "./copy-link";
import { ClaimSource, Evidence } from "./evidence";

export function AppName({ app, note }: { app: { name: string; domain: string }; note?: string }) {
  return (
    <div className="flex items-center gap-3">
      <AppLogo name={app.name} domain={app.domain} />
      <div>
        <p className="text-title font-semibold">
          {app.name} <span className="font-normal text-muted">{app.domain}</span>
        </p>
        {note && <p className="text-label text-muted">{note}</p>}
      </div>
    </div>
  );
}

export function ShareAndStatus({ doc }: { doc: Doc }) {
  return (
    <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-3">
      <CopyLink />
      <p className="text-label text-muted">
        {doc.reviewed ? "Reviewed by a person" : "Not reviewed by a person yet"}
        <br />
        Sources checked <time dateTime={doc.checkedAt}>{longDate(doc.checkedAt)}</time>
      </p>
    </div>
  );
}

/** Do you need your own app, and is there an MCP server? Both apply to the whole app. */
export function AccessRoute({ doc: d, routeClaimIds }: { doc: Doc; routeClaimIds: string[] }) {
  return (
    <>
      <Section title="Do you need your own OAuth app?">
        <dl className="grid gap-5">
          <Row
            term="Route"
            item={d.accessType === "unknown" ? null : { text: ACCESS_TYPES[d.accessType], claimIds: d.ownApp?.claimIds ?? routeClaimIds }}
            claims={d.claims}
          />
          <Row term="Your own app" item={d.ownApp} claims={d.claims} />
          {d.readyRoute && <Row term="Shorter route" item={d.readyRoute} claims={d.claims} />}
        </dl>
      </Section>
      {d.mcp && Object.values(d.mcp).some(Boolean) && (
        <Section title="Official MCP server">
          <dl className="grid gap-5">
            <Row term="Address" item={d.mcp.url} claims={d.claims} />
            <Row term="Who may connect" item={d.mcp.whoMayConnect} claims={d.claims} />
            <Row term="Registration" item={d.mcp.registration} claims={d.claims} />
            <Row term="Tools" item={d.mcp.tools} claims={d.claims} />
            <Row term="Token lifetime" item={d.mcp.tokenLifetime} claims={d.claims} />
            {d.mcp.fallback && <Row term="If it does not fit" item={d.mcp.fallback} claims={d.claims} />}
          </dl>
        </Section>
      )}
    </>
  );
}

export function OpenPointsAndSources({ doc: d }: { doc: Doc }) {
  return (
    <>
      {d.unsettled.length > 0 && (
        <Section title="What we could not settle">
          <ul className="grid gap-x-12 gap-y-5 md:grid-cols-2">
            {d.unsettled.map((u, i) => (
              <li key={i}>
                <p className="max-w-[60ch]">{u.text}</p>
                {u.claimIds.length > 0 && <Evidence ids={u.claimIds} claims={d.claims} heading="disagree" />}
              </li>
            ))}
          </ul>
        </Section>
      )}
      {d.claims.length > 0 && <Sources claims={d.claims} />}
      <p className="mt-16">
        <Link href="/" className="btn btn-primary">
          Check another app
        </Link>
      </p>
    </>
  );
}

export function Section({ title, id, children }: { title: string; id?: string; children: React.ReactNode }) {
  return (
    <section id={id} className="mt-16 border-t border-hairline pt-8">
      <h2 className="mb-6 text-heading font-semibold">{title}</h2>
      {children}
    </section>
  );
}

function Row({ term, item, claims }: { term: string; item: Item | null; claims: Claim[] }) {
  return (
    <div className="grid gap-x-8 gap-y-1 md:grid-cols-[220px_minmax(0,1fr)]">
      <dt className="text-muted">{term}</dt>
      <dd className="[overflow-wrap:anywhere]">
        {item ? <p className="max-w-[66ch]">{item.text}</p> : <p className="text-muted">Not established</p>}
        {item && <Evidence ids={item.claimIds} claims={claims} />}
      </dd>
    </div>
  );
}

function Sources({ claims }: { claims: Claim[] }) {
  return (
    <section className="mt-16 border-t border-hairline pt-8">
      <details>
        <summary className="-mx-2 inline-flex min-h-11 items-center gap-3 rounded-control px-2 hover-row">
          <h2 className="text-heading font-semibold">All sources</h2>
          <span className="text-label text-muted">{claims.length} claims</span>
        </summary>
        <ul className="mt-5 grid gap-x-12 gap-y-6 text-label text-muted md:grid-cols-2">
          {claims.map((c) => (
            <li key={c.id}>
              <ClaimSource claim={c} />
            </li>
          ))}
        </ul>
      </details>
    </section>
  );
}

const longDate = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
