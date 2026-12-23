# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Next.js (TypeScript), Tailwind and shadcn/ui, hosted on Vercel. Supabase stores guides and runs. OpenRouter supplies the models, Firecrawl supplies search and page fetching, and GitHub's API supplies issues. Set in `PLAN.MD`.

## Users

**Primary:** a developer, solo or on a small team, building an AI agent. They are deciding whether to let their users connect a given app, and have not written the integration yet. They may know nothing about what the app allows. Their job is to find out what stands between them and a working "Connect" button before they commit time to it.

**Secondary:** reviewers of the Composio take-home assignment this was built for. They see the real product, not a special version.

## Product Purpose

Type an app name. See what an agent can do in that app and how hard access is for you, your company and your customers. Then tick the actions you want and choose who will connect, to get one plan: what the agent does, where you must step in, how long it takes, and what proof is needed.

OAuth approval can take an hour, take weeks, or be closed to the developer entirely, and many find out after building. The product moves that discovery to the start.

It succeeds when:

- a stranger gets the verdict within 30 seconds of reading;
- the developer can see exactly where they must take over from an agent;
- every sourced claim opens to a page that contains the quote;
- an unfamiliar app produces a guide live, and a made-up app produces "Unknown".

## Positioning

Difficulty belongs to the app, the action and the audience together, not to the app alone. Reading Gmail and sending from Gmail get different answers. So do your own Slack workspace and your customers' workspaces.

Every claim carries a label for how it is known, and code, not a model, checks that the quote exists at its source.

## Operating Context

- The developer arrives with an app in mind, often mid-planning, and will act on the answer in provider consoles, docs and review forms.
- Flow: search by app name alone, confirm the app from up to three matches, open its saved overview or watch a live run, then tick one or more actions and an audience to get a guide.
- Do not ask what the agent will do or who will connect before the developer has seen what the app allows.
- Live runs target under 3 minutes. This has not been measured.
- Overviews and guides are shared by link. Opening a link never starts paid work; a person must press a button. There are no accounts.
- A live overview or guide says "Not reviewed" until a person checks it.

## Capabilities and Constraints

**In v1:** example guides for six apps (Slack, WhatsApp, LinkedIn, Swiggy, Linear, Notion), which still need a review by a person, a live overview for any app, a live guide for any set of actions in it, a process canvas in every guide, a shareable link, GitHub issues as community evidence, and a logged check of official servers. A hands-on setup attempt in Linear is still to do.

**Not in v1:** user accounts, automated form filling on the website, completed provider approvals, and evidence from Reddit, Stack Overflow, forums or Hacker News.

**Fixed terms.** Use these words exactly, everywhere:

- Verdicts: Easy, Review needed, Blocked, Unknown
- Evidence labels: Tested, Sourced, Community report, Unverified
- Step owners: Agent; Agent drafts, you approve; Only you
- Gates: Build (works for you), Share (others can connect), Scale (holds up under use)

- Actions: named per app, in the app's own terms, starting with a verb
- Audiences: Only me, My own company, My customers

**Constraints**

- Every app someone checks is saved and listed on the home page for everyone. A page no person has reviewed says so. No unreviewed page is indexed by search engines.
- Hands-on time is our estimate and always says so. A video or another proof is shown only when a cited source mentions it.

- Logins, one-time codes, payments, legal terms, verification and submission are always "Only you".
- A Community report never decides a verdict alone.
- A guide never contradicts a settled verdict in its app's overview.
- "Tested" comes only from a logged setup attempt.
- Hands-on time and waiting time are always shown separately.
- The site is public and each live run costs money, so runs are limited. The interface must explain a reached limit and still offer saved guides.
- A run is lost if the page is closed before it finishes. Say so while it runs.

**Undecided**

- Whether the starting limits are right: 5 research runs a day and 2 per visitor; 25 written guides a day and 8 per visitor
- Whether Supabase stays in v1 or only saved guides ship
- Whether the default models meet the cost target
- The hours left before the deadline
- Which provider the Linear attempt's result is shown under, since Linear is not one of the five example guides

## Brand Commitments

- Name: Pre-Auth. No logo exists.
- Dark interface at the quality of Grafana or a strong YC product; dark only in v1.
- The visual direction is a transit line map. `DESIGN.md` owns the details.
- Voice: plain, direct and specific. State the verdict first. Say "don't build this" when that is the answer.

## Evidence on Hand

- Source links for the example apps are listed in `PLAN.MD`. What has been checked since then is in `docs/evidence.md`.
- Three overviews (Slack, Linear, Swiggy) and five guides ship in `guides/`. Their sourced quotes were found on provider pages, but no person has reviewed them yet. No setup logs exist.
- No users, testimonials, customers or usage numbers exist. Do not invent any.

## Product Principles

1. **Answer first, evidence next to it.** The verdict comes before the explanation, and its support is one step away.
2. **Unknown is an answer.** Show gaps plainly. Never fill them with plausible steps.
3. **Shortest path first.** Offer a ready-made route, such as a Composio managed app or official MCP server, before direct OAuth.
4. **Never blur who acts.** The developer must always know which steps are theirs.
5. **Trust is enforced in code.** Labels, limits and "Only you" steps do not depend on a model behaving well.

## Accessibility & Inclusion

Assumed, not yet confirmed: WCAG 2.2 AA. Verdicts, owners and evidence labels never rely on colour alone, and the process canvas has an equivalent ordered list for keyboard and screen reader users.
