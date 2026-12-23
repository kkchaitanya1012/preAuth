/** Reduce page text and quotes to the same plain form, so markup differences do not matter. */
export function normalise(s: string): string {
  return s
    .normalize("NFKC")
    .replace(/!?\[([^\]]*)\]\((?:[^()\s]|\([^()]*\))*(?:\s+"[^"]*")?\)/g, "$1")
    .replace(/<\/?[a-z][^>]*>/gi, "")
    .replace(/\\([\\`*_{}[\]()#+\-.!|>~])/g, "$1")
    .replace(/[*`]|(?<![A-Za-z0-9])_+|_+(?![A-Za-z0-9])/g, "")
    .replace(/[\u2018\u2019\u201b]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/[\u2010-\u2015]/g, "-")
    .replace(/[\u200b-\u200d\ufeff\u00ad]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

export function quoteOnPage(quote: string, page: string): boolean {
  const q = normalise(quote);
  if (q.length < 8) return false;
  return normalise(page).includes(q);
}

const NUMBER_WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];

/** Exact details in a claim: addresses, scopes, code names and numbers. */
function details(claim: string): string[] {
  const c = normalise(claim);
  const code = c.match(/https?:\/\/[^\s,;)]+|\/?[a-z0-9]+(?:[:_/.][a-z0-9]+)+/g) ?? [];
  const rest = code.reduce((t, x) => t.replace(x, " "), c);
  return [...code.map((x) => x.replace(/[.:/]+$/, "")), ...(rest.match(/\d+(?:[.,]\d+)*/g) ?? [])];
}

/**
 * Being on the page is not enough. A heading or a fragment proves nothing, so the quote must be a
 * real passage and must itself contain every exact detail the claim states. Returns the problem.
 */
export function weakness(claim: string, quote: string): string | null {
  const q = normalise(quote);
  if (q.split(" ").length < 5 || q.length < 25) return "The quote is too short to support this.";
  const words = new Set(q.match(/[a-z0-9]+(?:[.,]\d+)*/g) ?? []);
  const missing = details(claim).filter((d) => {
    if (/^\d/.test(d) && !/[:_/]/.test(d)) return !words.has(d) && !words.has(NUMBER_WORDS[Number(d)] ?? "");
    return !q.includes(d);
  });
  return missing.length ? `The quote does not mention ${missing.slice(0, 3).join(", ")}.` : null;
}
