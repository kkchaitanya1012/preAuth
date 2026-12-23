# Pre-Auth

**Type an app name. Find out what stands between you and a working Connect button, before you write any code.**

For developers whose AI agent needs its users to connect an app such as Slack or LinkedIn. Pre-Auth shows what an agent can do there, how hard access is for you, your company and your customers, and then writes a step plan: what your agent does, where you must step in, and how long you will wait.

[![Watch the 25 second demo](docs/demo.jpg)](docs/demo.mp4)

[Watch the demo video](docs/demo.mp4) (25 seconds) · Live site: not deployed yet, see [Run it](#run-it)

Built as a take-home for Composio's APM Integrations role.

## The experience

**1. Type an app.** Saved apps open at once. For anything else, an agent reads the provider's documents while you watch. Notion, which had no saved guide, took 2 minutes 5 seconds and $0.07.

![Home page with a search box and saved apps](docs/images/home.png)
![A live run on Notion, with the sources read so far](docs/images/live-run.png)

**2. See what is possible, and for whom.** In Slack, the same action is easy for you and needs a review for your customers. Tick the actions you want.

![Slack actions with a verdict for each audience](docs/images/overview.png)

**3. Get one plan.** The top answers the first questions: how hard, how much work, how much waiting, and whether a video or manual review is needed.

![The Slack plan with its verdict and what to expect](docs/images/guide.png)

**4. See who does what.** Blue stops are the agent's. White stops are only yours.

<img src="docs/images/who-does-what.png" alt="Process map that moves between agent steps and your steps" width="640">

**5. Check anything.** Every fact opens to its quote and source. Every page has a link you can share.

![A step opened to show its quote and source](docs/images/evidence.png)

## How I understood the problem

A **provider OAuth app** is how a provider such as Slack knows your product. You register it once, it holds your credentials and permissions, and the provider decides what it may do. Your **integration** is the code that uses it. A **connection** is one user agreeing to let it act for them.

Approval attaches to the first, but users feel it in the third: an OAuth app can work for its developer and be refused for every customer. So "how hard is Slack?" has no answer. "How hard is it for *my customers* to *search messages* in Slack?" does. That sentence shaped the whole product.

## Key decisions

| Decision | Why |
|---|---|
| Rate each action for each audience, not the app | One score per app is wrong for most readers |
| Ask only for the app name | My first version also asked for the action and audience. A developer new to an app cannot know those yet |
| Mark every step Agent, "Agent drafts, you approve", or Only you | Logins, payments, terms and submissions stay with a person. Code enforces this |
| Show work and waiting separately | Two hours of work and ten weeks of review are different problems |
| Let code grant trust, not the model | A model cannot confirm its own claim. Code re-reads the page and looks for the quote |
| Allow "Unknown" | A confident wrong answer costs more than an honest gap |
| Save every finished run | The next person gets it at once, and the library grows towards 100 apps |

**Scope.** I put the effort into finding blockers early and proving them, because the expensive surprise is learning in week three that you needed ten active workspaces before applying. I left out filling in provider consoles, accounts and teams, and producing 100 guides.

The reasoning, and what changed my mind, is in [decisions and learnings](docs/decisions-and-learnings.md).

## Example apps

| App | Why it is here | For your customers |
|---|---|---|
| Slack | Easy inside your workspace, hard outside it | Marketplace review, after 10 active workspaces |
| WhatsApp | Proof is the work | App Review, with a recording for each permission |
| LinkedIn | Who you are matters | Two reviews, open only to registered organizations |
| Swiggy | Access by invitation | Every application is reviewed |
| Linear | Clients register themselves | Unknown: the sources do not settle it |
| Notion | Generated live, unprepared | Easy for most actions, no marketplace review |

## How agents are used

```
App finder    model   name to at most three candidates, you confirm
Researcher    model   searches, reads pages, returns claims with quotes
Verifier      code    re-reads each source, grants or refuses the label
Writer        model   writes only from checked claims
Rules         code    corrects step owners, verdicts and times
```

Each run has a limit on searches, pages and cost. The site has daily limits as well.

## What was tested, sourced and left uncertain

- **Tested:** five official servers were contacted without signing in. This settled two questions Slack's documents had left open. No sign-in or approval was attempted.
- **Sourced:** every quote in the example guides was found again on its live page. 13 important claims were also compared with the text around them, and all held.
- **Corrected:** an early Linear guide said Easy without enough proof, and the first WhatsApp overview came back empty. Both led to a new rule in the code.
- **Uncertain:** each guide has a "What we could not settle" section.

Full list: [what was checked, corrected and left open](docs/evidence.md).

## What I learned

- The hard part is often not technical. Slack wants active workspaces and LinkedIn wants a registered organization. Code fixes neither.
- Requirements can be circular. Slack's MCP server is closed to unlisted apps, but listing needs 10 active workspaces.
- A real quote can still fail to support a claim, so finding it is necessary but not enough.
- Prompts request, code guarantees. Every rule that mattered moved into code with a test.
- One request to the real server can beat ten pages about it.

## Run it

You need Node.js 20.9 or later.

```
npm install
npm run dev
```

Open http://localhost:3000. The example guides work without any keys.

For live runs, copy `.env.example` to `.env.local`, then fill in `OPENROUTER_API_KEY`, `FIRECRAWL_API_KEY` and `APP_SECRET`. `GITHUB_TOKEN` is optional. Never commit `.env.local`. An overview has cost up to $0.09, and a plan up to $0.10.

Runs made on your computer are saved in `.data/`, which git ignores.

**To deploy:** run `supabase/schema.sql` in Supabase and set the two Supabase keys. Live runs stay off in production without them, because the spending limits need shared storage. Also set a spending cap on the OpenRouter key. The visitor limit relies on a header that Vercel sets, so review `lib/request.ts` before hosting elsewhere.

**To check it:**

```
npm test
npm run typecheck
npm run check:guide -- guides/slack.json   # finds every quote on its live page
npm run probe                              # asks official servers how clients connect
```

**To add an example:** copy a run from `.data/` to `guides/` and import it in `guides/index.ts`. After a person has checked it against its sources, set `"reviewed": true`.

## Limitations

- **Nobody has followed a guide to an approval.** The steps come from documents, not from completed setups.
- **No person has reviewed the example guides yet.** Each page says so.
- **Hands-on times are estimates** and are labelled Unverified.
- **A quote check is not a meaning check.** A second model to challenge claims was planned and is not built.
- **Saved guides do not refresh themselves.** Each shows the date its sources were checked.
- **Supabase storage is written but has not been run** against a real database.
- **A full security audit has not been done.** The main risks were designed for and have tests.
- **Closing the page stops a live run**, and nothing is saved.

## Where things are

| Path | Contents |
|---|---|
| `app/`, `components/` | Pages and interface |
| `lib/` | Research, verification, rules, limits and storage |
| `guides/` | Example guides shipped with the code |
| `docs/` | Decisions, evidence, images and the demo |
| `logs/` | Results of server checks |
| `PLAN.MD`, `PRODUCT.md`, `DESIGN.md` | Working plan, product notes and design system |

Built with Next.js, TypeScript and Claude Code.
