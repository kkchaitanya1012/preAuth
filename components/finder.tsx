"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { hrefOf } from "@/lib/guide-link";
import { matchSchema, type Match } from "@/lib/schema";
import { AppLogo } from "./app-logo";
import { LiveRun } from "./live-run";
import { SavedGuides, type SavedGuide } from "./saved-guides";
import { OFFLINE, post, useRun } from "./use-run";

type Saved = { slug: string; name: string; domain: string; summary: string; reviewed: boolean; guides: SavedGuide[] };
type View =
  | { at: "search"; busy: boolean; error?: string }
  | { at: "pick"; matches: Match[]; byUrl: boolean }
  | { at: "run"; app: Match };

export function Finder({ saved, live }: { saved: Saved[]; live: boolean }) {
  const [query, setQuery] = useState("");
  const [view, setView] = useState<View>({ at: "search", busy: false });
  const { run, start, stop } = useRun();
  const abort = useRef<AbortController | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const first = useRef(true);

  useEffect(() => () => abort.current?.abort(), []);
  // Each screen replaces the last, so move focus to its heading for keyboard and screen reader users.
  useEffect(() => {
    if (first.current) first.current = false;
    else heading.current?.focus();
  }, [view.at]);

  async function find(q: string) {
    setView({ at: "search", busy: true });
    abort.current = new AbortController();
    try {
      const res = await post("/api/resolve", { query: q }, abort.current.signal);
      const json = await res.json();
      if (!res.ok) return setView({ at: "search", busy: false, error: json.message ?? OFFLINE });
      setView({ at: "pick", matches: matchSchema.array().parse(json.matches), byUrl: false });
    } catch {
      setView({ at: "search", busy: false, error: OFFLINE });
    }
  }

  function begin(app: Match) {
    setView({ at: "run", app });
    void start({ token: app.token });
  }

  function reset() {
    abort.current?.abort();
    stop();
    setView({ at: "search", busy: false });
  }

  return (
    <main className="mx-auto max-w-[1200px] px-5 pt-8 pb-24 md:px-8 md:pt-14">
      {view.at === "search" && (
        <>
          <h1 ref={heading} tabIndex={-1} className="max-w-[24ch] text-verdict font-bold">
            What stands between you and a working Connect button?
          </h1>
          <p className="mt-3 max-w-[58ch] text-muted">Type an app and see what an agent can do in it. Then pick actions to get the steps: what your agent does, where you must step in, and how long it takes.</p>
          <form
            className="mt-10 grid max-w-[760px] gap-5"
            onSubmit={(e) => {
              e.preventDefault();
              if (query.trim().length >= 2) void find(query.trim());
            }}
          >
            <TextField label="App name or website" value={query} onChange={setQuery} error={view.error} disabled={!live} autoFocus />
            <div className="flex flex-wrap items-center gap-4">
              <button className="btn btn-primary min-w-32" disabled={!live || view.busy || query.trim().length < 2}>
                {view.busy ? "Searching" : "Find the app"}
              </button>
              {!live && <p className="max-w-[48ch] text-label text-muted">Live search is switched off right now. Saved apps still open.</p>}
            </div>
          </form>

          <section className="mt-16 border-t border-hairline pt-8">
            <h2 className="text-heading font-semibold">Saved apps</h2>
            <p className="mt-2 max-w-[62ch] text-muted">Every app people check here is saved. These open at once and use none of your runs.</p>
            <ul className="mt-6 grid gap-x-16 gap-y-10 lg:grid-cols-2">
              {saved.map((o) => (
                <li key={o.slug}>
                  <Link href={hrefOf(o.slug)} className="-mx-3 flex items-start gap-4 rounded-control px-3 py-2 hover-row">
                    <AppLogo name={o.name} domain={o.domain} />
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold">{o.name}</span>
                      <span className="block text-label text-muted">{o.summary}</span>
                      {!o.reviewed && <span className="mt-1 block text-label text-muted">Not reviewed by a person yet</span>}
                    </span>
                  </Link>
                  {o.guides.length > 0 && (
                    <div className="mt-3 md:pl-14">
                      <h3 className="text-label font-semibold">Steps already written</h3>
                      <SavedGuides guides={o.guides.slice(0, 3)} />
                      {o.guides.length > 3 && (
                        <Link href={hrefOf(o.slug)} className="link text-label">
                          See all {o.guides.length}
                        </Link>
                      )}
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </section>
        </>
      )}

      {view.at === "pick" && (
        <Picker
          heading={heading}
          query={query}
          matches={view.matches}
          byUrl={view.byUrl || view.matches.length === 0}
          onPick={begin}
          onNone={() => setView({ ...view, byUrl: true })}
          onUrl={(u) => {
            setQuery(u);
            void find(u);
          }}
          onBack={reset}
        />
      )}

      {view.at === "run" && run && (
        <LiveRun
          heading={heading}
          app={view.app}
          title={{ running: `Checking ${view.app.name}`, waiting: `Someone is already checking ${view.app.name}`, failed: "The check did not finish" }}
          run={run}
          onStop={reset}
          stopLabel="Back to search"
          onRetry={() => begin(view.app)}
        />
      )}
    </main>
  );
}

function Picker(p: {
  heading: React.RefObject<HTMLHeadingElement | null>;
  query: string;
  matches: Match[];
  byUrl: boolean;
  onPick: (m: Match) => void;
  onNone: () => void;
  onUrl: (u: string) => void;
  onBack: () => void;
}) {
  const [url, setUrl] = useState("");
  const [bad, setBad] = useState(false);
  const none = p.matches.length === 0;
  return (
    <div className="max-w-[760px]">
      <h1 ref={p.heading} tabIndex={-1} className="text-verdict font-bold [overflow-wrap:anywhere]">
        {none ? `No app found for “${p.query}”` : "Which one do you mean?"}
      </h1>
      <p className="mt-3 text-muted">{none ? "Check the spelling, or give us its website." : "Check the website address. Different companies can share a name."}</p>
      {!none && (
        <ul className="mt-8 grid gap-1">
          {p.matches.map((m) => (
            <li key={m.domain}>
              <button type="button" onClick={() => p.onPick(m)} className="-mx-3 flex w-[calc(100%+1.5rem)] items-center gap-4 rounded-control px-3 py-3 text-left hover-row active:bg-raised">
                <AppLogo name={m.name} domain={m.domain} size={48} />
                <span className="min-w-0">
                  <span className="block font-semibold">
                    {m.name} <span className="font-normal">{m.domain}</span>
                  </span>
                  {m.tagline && <span className="block text-label text-muted">{m.tagline}</span>}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {p.byUrl ? (
        <form
          className="mt-8 grid gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (/^(https?:\/\/)?[^\s/.]+(\.[^\s/.]+)+(\/\S*)?$/i.test(url.trim())) p.onUrl(url.trim());
            else setBad(true);
          }}
        >
          <TextField
            label="Website address"
            value={url}
            onChange={(v) => {
              setUrl(v);
              setBad(false);
            }}
            error={bad ? "Enter an address such as example.com." : undefined}
          />
          <div className="flex flex-wrap gap-3">
            <button className="btn btn-primary">Use this website</button>
            <button type="button" onClick={p.onBack} className="btn btn-quiet">
              Change the search
            </button>
          </div>
        </form>
      ) : (
        <div className="mt-6 flex flex-wrap gap-3">
          <button type="button" onClick={p.onNone} className="btn btn-quiet">
            None of these
          </button>
          <button type="button" onClick={p.onBack} className="btn btn-quiet">
            Change the search
          </button>
        </div>
      )}
    </div>
  );
}

function TextField(p: { label: string; value: string; onChange: (v: string) => void; error?: string; disabled?: boolean; autoFocus?: boolean }) {
  const id = p.label.replace(/\W+/g, "-").toLowerCase();
  return (
    <div>
      <label htmlFor={id} className="block font-semibold">
        {p.label}
      </label>
      <input
        id={id}
        value={p.value}
        onChange={(e) => p.onChange(e.target.value)}
        disabled={p.disabled}
        autoFocus={p.autoFocus}
        maxLength={200}
        autoComplete="off"
        autoCapitalize="none"
        spellCheck={false}
        aria-invalid={Boolean(p.error)}
        aria-describedby={p.error ? `${id}-error` : undefined}
        className="mt-2 h-12 w-full rounded-control border border-rail bg-platform px-3.5 text-title disabled:text-muted aria-invalid:border-blocked"
      />
      <p id={`${id}-error`} role="alert" className="mt-2 text-label text-blocked empty:hidden">
        {p.error}
      </p>
    </div>
  );
}
