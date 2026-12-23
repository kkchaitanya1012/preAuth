import "server-only";
import { z } from "zod";
import type { Budget } from "./budget";
import { env } from "./env";
import { isOfficial } from "./net";

const ISSUE = /^https:\/\/github\.com\/([A-Za-z0-9-]+)\/([A-Za-z0-9._-]+)\/issues\/(\d+)(?:#issuecomment-(\d+))?$/;

async function get(path: string, signal: AbortSignal): Promise<unknown> {
  const res = await fetch(`https://api.github.com${path}`, {
    headers: {
      accept: "application/vnd.github+json",
      "user-agent": "pre-auth",
      ...(env.github() ? { authorization: `Bearer ${env.github()}` } : {}),
    },
    signal: AbortSignal.any([signal, AbortSignal.timeout(15_000)]),
  });
  if (!res.ok) throw new Error(`GitHub returned ${res.status}`);
  return res.json();
}

const post = z.object({
  html_url: z.string(),
  body: z.string().nullish(),
  created_at: z.string(),
  author_association: z.string(),
});

export type IssueHit = { url: string; title: string; body: string };

export async function searchIssues(query: string, budget: Budget): Promise<IssueHit[]> {
  if (!env.github()) return [];
  budget.search();
  const q = encodeURIComponent(`${query.slice(0, 200)} is:issue`);
  const json = z
    .object({ items: z.array(post.extend({ title: z.string() })) })
    .parse(await get(`/search/issues?q=${q}&per_page=5`, budget.signal));
  return json.items.map((i) => ({ url: i.html_url, title: i.title.slice(0, 200), body: (i.body ?? "").slice(0, 3000) }));
}

export type IssueText = { text: string; date: string; fromProvider: boolean };
export const isIssueUrl = (url: string) => ISSUE.test(url);

/** Reads through GitHub's API, so the author's role comes from GitHub and never from the text. */
export async function readIssue(url: string, appDomain: string, signal: AbortSignal): Promise<IssueText> {
  const m = ISSUE.exec(url);
  if (!m) throw new Error("Not a GitHub issue address");
  const [, owner, repo, number, comment] = m;
  const p = post.parse(
    await get(`/repos/${owner}/${repo}/issues/${comment ? `comments/${comment}` : number}`, signal),
  );
  if (p.html_url.toLowerCase() !== url.toLowerCase()) throw new Error("Issue has moved");
  const maintainer = p.author_association === "OWNER" || p.author_association === "MEMBER";
  return {
    text: p.body ?? "",
    date: p.created_at.slice(0, 10),
    fromProvider: maintainer && (await ownedByProvider(owner!, appDomain, signal)),
  };
}

/** GitHub must have verified the organisation's domain, and that domain must be the provider's. */
async function ownedByProvider(owner: string, appDomain: string, signal: AbortSignal): Promise<boolean> {
  try {
    const org = z
      .object({ is_verified: z.boolean().optional(), blog: z.string().nullish() })
      .parse(await get(`/orgs/${owner}`, signal));
    if (!org.is_verified || !org.blog) return false;
    return isOfficial(/^https?:\/\//.test(org.blog) ? org.blog : `https://${org.blog}`, appDomain);
  } catch {
    return false;
  }
}
