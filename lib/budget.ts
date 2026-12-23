export class BudgetError extends Error {}

/** Per-run caps. Every paid call goes through here, so no prompt can raise them. */
export class Budget {
  static readonly SEARCHES = 10;
  static readonly FETCHES = 15;
  /** Fetches the Researcher may not touch, so the verifier can always run. */
  static readonly VERIFY_RESERVE = 7;
  static readonly MAX_COST_USD = 0.5;

  searches = 0;
  fetches = 0;
  costUsd = 0;

  constructor(readonly signal: AbortSignal) {}

  search() {
    this.signal.throwIfAborted();
    if (this.searches >= Budget.SEARCHES) throw new BudgetError("Search limit reached");
    this.searches++;
  }

  fetch(by: "research" | "verify") {
    this.signal.throwIfAborted();
    const cap = by === "research" ? Budget.FETCHES - Budget.VERIFY_RESERVE : Budget.FETCHES;
    if (this.fetches >= cap) throw new BudgetError("Page fetch limit reached");
    this.fetches++;
  }

  spend(usd: number) {
    if (Number.isFinite(usd) && usd > 0) this.costUsd += usd;
  }

  /** Whether the Researcher can still look something up. */
  get canExplore() {
    return this.searches < Budget.SEARCHES && this.fetches < Budget.FETCHES - Budget.VERIFY_RESERVE && this.researchFundsLeft;
  }

  /** Research stops early, leaving room for the guide to be written. */
  get researchFundsLeft() {
    return this.costUsd < Budget.MAX_COST_USD * 0.6;
  }
}
