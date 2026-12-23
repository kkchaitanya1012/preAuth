import "server-only";
import type { Budget } from "./budget";
import { scrape, type Page } from "./firecrawl";
import { isIssueUrl, readIssue } from "./github";
import { isOfficial, publicUrl } from "./net";
import { quoteOnPage, weakness } from "./quote";
import type { Claim, RawClaim } from "./schema";

/**
 * The only code that grants a label during a live run. No model is involved.
 * "Tested" is never granted here: it is set by hand with a linked log.
 */
export async function verify(
  raw: RawClaim[],
  appDomain: string,
  budget: Budget,
  onChecked: (n: number) => void = () => {},
  /** Continue numbering after claims that already exist. */
  startAt = 0,
): Promise<Claim[]> {
  const pages = new Map<string, Promise<Page>>();
  // Two readers at a time, which is what a small Firecrawl plan allows.
  const lanes: Promise<unknown>[] = [Promise.resolve(), Promise.resolve()];
  const read = (href: string) => {
    const key = href.replace(/\/$/, "");
    let p = pages.get(key);
    if (!p) {
      const lane = pages.size % lanes.length;
      p = lanes[lane]!.then(() => scrape(href, "verify", budget));
      lanes[lane] = p.catch(() => {});
      pages.set(key, p);
    }
    return p;
  };

  let checked = 0;
  // Official pages first: they are the ones worth spending the fetch allowance on.
  const usable = raw
    .filter((c) => publicUrl(c.url))
    .sort((a, b) => Number(isOfficial(b.url, appDomain)) - Number(isOfficial(a.url, appDomain)));

  const claims = await Promise.all(
    usable.map(async (c, i): Promise<Claim> => {
      const base = { ...c, id: `c${startAt + i + 1}` };
      const result = await check(c, appDomain, budget, read);
      onChecked(++checked);
      return { ...base, ...result };
    }),
  );
  budget.signal.throwIfAborted();
  return claims;
}

async function check(
  c: RawClaim,
  appDomain: string,
  budget: Budget,
  read: (href: string) => Promise<Page>,
): Promise<Pick<Claim, "label" | "note" | "date">> {
  const weak = weakness(c.claim, c.quote);
  if (weak) return { label: "unverified", note: weak };
  try {
    if (isIssueUrl(c.url)) {
      const issue = await readIssue(c.url, appDomain, budget.signal);
      if (!quoteOnPage(c.quote, issue.text)) return { label: "unverified", note: "The quote was not found in this issue." };
      return issue.fromProvider
        ? { label: "sourced", date: issue.date, note: "Posted by a maintainer in the provider's own repository." }
        : { label: "community", date: issue.date };
    }
    const page = await read(publicUrl(c.url)!.href);
    if (!quoteOnPage(c.quote, page.markdown)) return { label: "unverified", note: "The quote was not found on this page." };
    // Judge the address the page was served from, not the one that was cited.
    return isOfficial(page.finalUrl, appDomain)
      ? { label: "sourced" }
      : { label: "unverified", note: "Third-party source." };
  } catch (e) {
    console.warn("verify: could not read", c.url, e instanceof Error ? e.message : "");
    return { label: "unverified", note: "This page could not be read automatically. Check it yourself." };
  }
}
