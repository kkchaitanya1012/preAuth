import { getDomain, parse } from "tldts";

const BLOCKED_SUFFIXES = [".local", ".internal", ".localhost", ".lan", ".home", ".corp", ".test", ".example", ".invalid", ".onion", ".arpa"];

/**
 * Accept only ordinary public web addresses. IP literals are refused outright, in every
 * notation, because the URL parser normalises decimal, octal and hex forms to dotted IPv4.
 */
export function publicUrl(input: string): URL | null {
  let url: URL;
  try {
    url = new URL(input);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  if (url.username || url.password || url.port) return null;
  if (!publicHost(url.hostname)) return null;
  url.hash = "";
  return url;
}

export function publicHost(host: string): boolean {
  const h = host.toLowerCase().replace(/\.$/, "");
  if (BLOCKED_SUFFIXES.some((s) => h.endsWith(s))) return false;
  const p = parse(h, { allowPrivateDomains: true });
  return !p.isIp && Boolean(p.domain) && Boolean(p.isIcann || p.isPrivate);
}

/** Turn "https://www.Example.com/path" or "example.com" into "example.com". */
export function normaliseDomain(input: string): string | null {
  const raw = input.trim();
  const url = publicUrl(/^[a-z][a-z0-9+.-]*:\/\//i.test(raw) ? raw : `https://${raw}`);
  if (!url) return null;
  return url.hostname.toLowerCase().replace(/\.$/, "").replace(/^www\./, "");
}

export function registrable(host: string): string | null {
  return getDomain(host, { allowPrivateDomains: true });
}

/** Providers that publish their official docs outside their own domain. Reviewed by hand. */
const META_DOCS = [{ host: "developers.facebook.com", path: "/docs/" }, { host: "developers.facebook.com", path: "/documentation/" }];
const EXTRA_OFFICIAL: Record<string, { host: string; path?: string }[]> = {
  "gmail.com": [{ host: "developers.google.com" }, { host: "support.google.com" }, { host: "cloud.google.com" }],
  "linkedin.com": [{ host: "learn.microsoft.com", path: "/en-us/linkedin/" }],
  "slack.com": [{ host: "slack.dev" }],
  "github.com": [{ host: "docs.github.com" }],
  "whatsapp.com": META_DOCS,
  "instagram.com": META_DOCS,
  "threads.com": META_DOCS,
};

/** Places on official domains where strangers can write. A quote there is not the provider speaking. */
const USER_CONTENT_LABELS = new Set(["community", "communities", "forum", "forums", "discuss", "discussions", "answers", "groups", "sites", "gist", "ideas", "feedback"]);
const USER_CONTENT_PATHS = /^\/(?:[a-z]{2}(?:-[a-z]{2})?\/)?(?:community|forums?|discussions?|answers|questions|thread|user|users|u|t)(?:\/|$)|\/(?:thread|community-guide)\//i;

export function isOfficial(pageUrl: string, appDomain: string): boolean {
  const url = publicUrl(pageUrl);
  if (!url) return false;
  const host = url.hostname.toLowerCase();
  const root = registrable(appDomain);
  if (!root) return false;
  if (host.split(".").some((l) => USER_CONTENT_LABELS.has(l))) return false;
  if (USER_CONTENT_PATHS.test(url.pathname)) return false;
  // Repositories, wikis and issues on github.com are written by anyone.
  if (host === "github.com" || host.endsWith(".githubusercontent.com")) return false;
  if (host === root || host.endsWith(`.${root}`)) return true;
  return (EXTRA_OFFICIAL[root] ?? []).some(
    (e) => (host === e.host || host.endsWith(`.${e.host}`)) && (!e.path || url.pathname.toLowerCase().startsWith(e.path)),
  );
}
