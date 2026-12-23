"use client";
import { ArrowUpRight } from "@phosphor-icons/react";
import { useEffect, useState } from "react";
import { STAGES, type Stage } from "@/lib/schema";
import { AppName } from "./guide-parts";
import type { RunState } from "./use-run";

export function LiveRun(p: {
  heading: React.RefObject<HTMLHeadingElement | null>;
  app: { name: string; domain: string };
  note?: string;
  title: { running: string; waiting: string; failed: string };
  run: RunState;
  onStop: () => void;
  stopLabel: string;
  onRetry: () => void;
}) {
  const { run } = p;
  const order = run.stages;
  const reads = order.includes("research");
  const at = run.stage === "done" ? order.length : run.stage ? order.indexOf(run.stage) : -1;
  const failed = Boolean(run.error);
  return (
    <div>
      <AppName app={p.app} note={p.note} />
      <h1 ref={p.heading} tabIndex={-1} className="mt-8 text-verdict font-bold">
        {failed ? p.title.failed : run.waiting ? p.title.waiting : p.title.running}
      </h1>
      {failed ? (
        <div role="alert" className="mt-3">
          <p className="max-w-[58ch]">{run.error}</p>
          <div className="mt-5 flex flex-wrap gap-3">
            <button type="button" onClick={p.onRetry} className="btn btn-primary">
              Try again
            </button>
            <button type="button" onClick={p.onStop} className="btn btn-quiet">
              {p.stopLabel}
            </button>
          </div>
        </div>
      ) : (
        <>
          <p className="mt-3 max-w-[58ch] text-muted">
            {run.waiting ? "It will open here when it is ready." : "Keep this page open. Closing it stops the run and nothing is saved."}
          </p>
          <div className="mt-5 flex items-center gap-5">
            <button type="button" onClick={p.onStop} className="btn btn-quiet">
              {run.waiting ? "Stop waiting" : "Stop the run"}
            </button>
            <Elapsed since={run.startedAt} />
          </div>
        </>
      )}

      {!run.waiting && at >= 0 && (
        <div className="mt-12 grid gap-x-16 gap-y-10 lg:grid-cols-[360px_minmax(0,1fr)]">
          <ol>
            {order.map((s, i) => {
              const state = i < at ? "done" : i === at ? (failed ? "stopped" : "now") : "ahead";
              return (
                <li key={s} aria-current={state === "now" ? "step" : undefined} className="grid grid-cols-[20px_minmax(0,1fr)] gap-x-4">
                  <div aria-hidden className="flex flex-col items-center">
                    <span
                      className={`mt-[3px] size-5 shrink-0 rounded-full border-4 ${
                        state === "done" ? "border-agent bg-agent" : state === "now" ? "border-agent" : state === "stopped" ? "border-blocked" : "border-rail"
                      }`}
                    />
                    {i < order.length - 1 && (
                      <span className="track -mb-[3px] grow bg-hairline">
                        <span className="run-track track track-agent block h-full" data-done={i < at} />
                      </span>
                    )}
                  </div>
                  <div className="min-h-16 pb-5">
                    <p className={state === "now" ? "font-semibold" : state === "ahead" ? "text-muted" : ""}>{STAGES[s]}</p>
                    <p className="text-label text-muted">
                      {state === "stopped" ? "Stopped here" : detail(s, state === "done", state === "now", run)}
                    </p>
                  </div>
                </li>
              );
            })}
          </ol>
          {reads && (
            <section>
              <h2 className="text-title font-semibold">Sources read</h2>
              {run.sources.length ? (
                <ul className="mt-3 grid gap-3">
                  {run.sources.map((s) => (
                    <Source key={s.url} {...s} />
                  ))}
                </ul>
              ) : (
                <p className="mt-3 text-label text-muted">Pages appear here as they are opened.</p>
              )}
            </section>
          )}
        </div>
      )}
      <p aria-live="polite" className="sr-only">
        {!failed && run.stage && run.stage !== "done" ? STAGES[run.stage] : ""}
      </p>
    </div>
  );
}

function detail(s: Stage, done: boolean, now: boolean, run: RunState): string {
  if (s === "research" && (done || now)) return `${run.sources.length} ${run.sources.length === 1 ? "source" : "sources"} read`;
  if (s === "verify" && (done || now) && run.count) return `${run.count.checked} of ${run.count.found} quotes checked`;
  return now ? "In progress" : "";
}

function Source({ url, title }: { url: string; title: string }) {
  if (!URL.canParse(url) || !/^https?:$/.test(new URL(url).protocol)) return null;
  const u = new URL(url);
  return (
    <li className="min-w-0 text-label">
      <a href={u.href} target="_blank" rel="noopener noreferrer nofollow" className="link inline-flex max-w-full items-center gap-1">
        <span className="truncate">{title || u.pathname}</span>
        <ArrowUpRight aria-hidden weight="bold" className="size-3 shrink-0" />
      </a>
      <span className="block text-muted">{u.hostname}</span>
    </li>
  );
}

function Elapsed({ since }: { since: number }) {
  const [now, setNow] = useState(since);
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const s = Math.max(0, Math.floor((now - since) / 1000));
  return (
    <p className="text-label text-muted tabular-nums">
      {Math.floor(s / 60)}:{String(s % 60).padStart(2, "0")} elapsed
    </p>
  );
}
