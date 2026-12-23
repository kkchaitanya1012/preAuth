"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { RunEvent, Stage } from "@/lib/schema";

export type RunState = {
  stages: Stage[];
  stage: Stage | "done" | null;
  sources: { url: string; title: string }[];
  count: { found: number; checked: number } | null;
  startedAt: number;
  waiting: boolean;
  error?: string;
};

export const OFFLINE = "The connection dropped. Check your network and try again.";

/** Starts a run, follows its events, then opens the finished page. */
export function useRun() {
  const router = useRouter();
  const [run, setRun] = useState<RunState | null>(null);
  const abort = useRef<AbortController | null>(null);
  useEffect(() => () => abort.current?.abort(), []);

  function stop() {
    abort.current?.abort();
    setRun(null);
  }

  async function start(body: { token: string } | { guide: string }) {
    abort.current?.abort();
    const ctl = (abort.current = new AbortController());
    let state: RunState = { stages: [], stage: null, sources: [], count: null, startedAt: Date.now(), waiting: false };
    const show = (patch: Partial<RunState>) => {
      state = { ...state, ...patch };
      if (!ctl.signal.aborted) setRun(state);
    };
    show({});
    const open = (slug: string) => {
      router.push(`/?guide=${encodeURIComponent(slug)}`);
      // A guide opens at the address it was started from, so the page must also be fetched again.
      router.refresh();
    };
    try {
      const res = await post("/api/run", body, ctl.signal);
      if (!res.ok) return show({ error: (await res.json()).message ?? OFFLINE });
      if (res.headers.get("content-type")?.startsWith("application/json")) {
        const json = await res.json();
        if (json.slug) return open(json.slug);
        show({ waiting: true });
        return (await waitFor(json.waitFor, ctl.signal)) ? open(json.waitFor) : show({ error: "The other run did not finish. Try again.", waiting: false });
      }
      let finished = false;
      for await (const e of readEvents(res)) {
        if (e.type === "plan") show({ stages: e.stages });
        else if (e.type === "stage") show({ stage: e.stage });
        else if (e.type === "source") show({ sources: [...state.sources, { url: e.url, title: e.title }] });
        else if (e.type === "count") show({ count: { found: e.found, checked: e.checked } });
        else if (e.type === "error") {
          finished = true;
          show({ error: e.message });
        } else {
          finished = true;
          show({ stage: "done" });
          open(e.slug);
        }
      }
      if (!finished) show({ error: "The run stopped before it finished. Nothing was saved." });
    } catch {
      show({ error: OFFLINE });
    }
  }

  return { run, start, stop };
}

export const post = (path: string, body: unknown, signal: AbortSignal) =>
  fetch(path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), signal });

async function* readEvents(res: Response): AsyncGenerator<RunEvent> {
  const reader = res.body!.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (done) return;
    buffer += value;
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    for (const line of lines) if (line) yield JSON.parse(line) as RunEvent;
  }
}

/** Another visitor is building the same page. Ask every five seconds, for at most five minutes. */
async function waitFor(slug: string, signal: AbortSignal): Promise<boolean> {
  for (let i = 0; i < 60; i++) {
    await new Promise((r) => setTimeout(r, 5000));
    signal.throwIfAborted();
    const res = await fetch(`/api/guide?slug=${encodeURIComponent(slug)}`, { signal });
    if (res.ok && (await res.json()).ready) return true;
  }
  return false;
}
