import "server-only";

const read = (k: string) => process.env[k]?.trim() || null;
const int = (k: string, fallback: number) => {
  const n = Number(read(k) ?? NaN);
  return Number.isInteger(n) && n >= 0 ? n : fallback;
};

export const env = {
  openrouter: () => read("OPENROUTER_API_KEY"),
  firecrawl: () => read("FIRECRAWL_API_KEY"),
  github: () => read("GITHUB_TOKEN"),
  supabaseUrl: () => read("SUPABASE_URL"),
  supabaseKey: () => read("SUPABASE_SERVICE_ROLE_KEY"),
  secret: () => {
    const s = read("APP_SECRET");
    if (s && s.length >= 32) return s;
    return process.env.NODE_ENV === "production" ? null : "development-only-secret-not-for-production";
  },
  researchModel: () => read("OPENROUTER_RESEARCH_MODEL") ?? "anthropic/claude-haiku-5.5",
  writeModel: () => read("OPENROUTER_WRITE_MODEL") ?? "anthropic/claude-sonnet-5.6",
  limits: () => ({
    runsPerDay: int("RUNS_PER_DAY", 5),
    runsPerVisitor: int("RUNS_PER_VISITOR_PER_DAY", 2),
    runsAtOnce: 2,
    // Writing a guide from claims already checked: no research and no Firecrawl credits. About $0.10 each.
    writesPerDay: int("WRITES_PER_DAY", 25),
    writesPerVisitor: int("WRITES_PER_VISITOR_PER_DAY", 8),
    writesAtOnce: 3,
    resolvesPerDay: 40,
    resolvesPerVisitor: 10,
  }),
};

/** Without shared storage the limits cannot hold, so production refuses to spend money. */
export function liveRunsReady(): boolean {
  const storage = Boolean(env.supabaseUrl() && env.supabaseKey()) || process.env.NODE_ENV !== "production";
  return Boolean(env.openrouter() && env.firecrawl() && env.secret()) && storage;
}
