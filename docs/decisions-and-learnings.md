# Decisions and learnings

The longer version of the README: how I understood the problem, what I chose, and what changed my mind.

## My understanding of the problem

**What a provider OAuth app is.** Before anyone can press "Connect Slack" in your product, your product must be known to Slack. You register an OAuth app with the provider. It gives you a client ID and secret, a list of allowed redirect addresses, and a set of scopes, which are the permissions your product may ask for.

There are three separate things, and mixing them up causes much of the confusion:

| Thing | How many | Who controls it |
|---|---|---|
| The provider OAuth app | One per product, per provider | The provider sets the rules and may review it |
| Your integration | The code that calls the provider's API or MCP server | You |
| A user's connection | One per user | The user agrees, and the provider issues a token for them |

Approval attaches to the first one, but users feel it in the third. An OAuth app can work perfectly for its developer and still be refused for every customer.

**Managed OAuth.** Composio's managed OAuth lets a developer use an app Composio has already registered. That removes the setup, but the developer's own name may not be on the consent screen, and the scopes and limits are shared. Developers who need their own app are back on the path this project explains. The research records a managed option where it finds one.

**Some apps skip registration.** Providers with an MCP server may let a client register itself. Linear does and Slack does not. That one fact can turn a weeks-long path into a short one, so the research looks for it first.

**The real question.** A developer asks "how hard is Slack?". That has no answer. "How hard is it for *my customers* to *search messages* in Slack?" does. The same action can be easy for your own workspace and need a marketplace review for everyone else.

## Product decisions

**1. Difficulty belongs to app, action and audience together.** The overview is a table: actions down the side; only me, my own company and my customers across the top. One score per app would be wrong for most readers.

**2. Ask only for the app name.** My first version asked for the action and the audience before searching. Someone meeting an app for the first time cannot answer that. Now the overview shows what is possible, and the developer chooses afterwards.

**3. Choose several actions and get one plan.** A real product needs more than one. The plan takes the hardest verdict among the chosen actions and says which action caused it.

**4. Say who does each step.** Every step is marked Agent, "Agent drafts, you approve", or Only you. Logins, codes, payments, accepting terms, identity checks and final submission are always Only you. Code enforces this, not the model.

**5. Keep hands-on time and waiting time apart.** Two hours of work followed by ten weeks of review is not "about ten weeks of work". Waiting times come only from sources. Hands-on time is my estimate and is labelled unverified.

**6. "Unknown" is a valid answer.** If no source settles a question, the guide says so and lists what is open. A confident wrong answer costs a developer far more than an honest gap.

**7. Code grants trust, not the model.** The model proposes a claim with a quote and an address. Plain code reads the page again, looks for the quote, checks that the page belongs to the provider, and grants the label. A model cannot promote its own claim.

**8. Every finished run is saved.** The next person who looks up the same app gets it at once, and the library grows from use. That is the route from a few examples towards 100.

## Scope

**In:** live lookup for any app, a sourced overview, a step plan for any set of actions, a map of who does what, shareable links, spending limits, and example apps chosen because they fail in different ways.

**Why this addresses the problem.** The painful part is not writing the OAuth code. It is discovering in week three that you needed ten active workspaces before you could apply. So I put the effort into finding the blockers early and proving them, and left the rest out.

**Left out on purpose:**

| Left out | Reason |
|---|---|
| Filling in provider consoles for the developer | It needs their login, and the risky steps are the ones a person should own |
| Accounts, teams, comments | They do not help a developer find their next step |
| 100 guides | The brief asks for a few varied apps and the live flow |
| A second model that challenges the claims ("Skeptic") | Planned but not built. Quote checks in code came first because they can be tested |
| Full app review at a provider | It takes weeks and a real product |

## How I used agents

| Role | Runs on | Job |
|---|---|---|
| App finder | Model | Turns a name into at most three candidates. The developer confirms |
| Researcher | Model with search and page reading | Looks for the provider's rules and returns claims with quotes |
| Verifier | Plain code | Re-reads each source and grants or refuses the label |
| Writer | Model | Writes only from checked claims |
| Rules | Plain code | Corrects step owners, verdicts and times that the claims do not support |

Agents are good at reading twelve pages in a minute. They are poor at knowing when they are wrong. That is why two of the five roles are not models.

I also used Claude Code to build the project, and to probe sign-in endpoints and check quotes. Those results are in [evidence.md](evidence.md).

## What I learned

**About providers**

- **The hard part is often not technical.** Slack wants 10 active workspaces before it accepts a submission. LinkedIn accepts only registered legal organizations for its Community Management API. No amount of code fixes either.
- **Requirements can be circular.** Slack's MCP server is closed to unlisted apps, and listing needs 10 active workspaces. If your product depends on that server, it is unclear how you reach 10. The documents do not resolve this, so the guide lists it as open.
- **Providers contradict themselves.** Two Slack pages state the minimum usage differently. Both are shown.
- **Recordings are a common hidden cost.** Slack, WhatsApp, LinkedIn and Swiggy all ask for a video or screen recording. WhatsApp wants a separate one for every permission. Guides therefore show this at the top.
- **Waiting times are rarely published in full.** LinkedIn's was not found. Meta gives an average, not a promise.

**About agents and evidence**

- **A quote that exists can still fail to support the claim.** Finding it proves the words are on the page, nothing more. Very short quotes are now marked down.
- **Prompts request, code guarantees.** The rules on trust, step owners and spending are in code with tests. One is not: checking that evidence covers the right audience is still an instruction to the model.
- **"Official source" is harder than matching a domain.** WhatsApp's documents live on Meta's developer site, so the first WhatsApp overview rejected all of them and came back empty.
- **Asking the server beats reading about it.** One unauthenticated request settled two Slack questions that the documents had left open.
- **An empty result must look different from a hard one.** "We found nothing" and "you are blocked" need separate words.

## What I would do next

1. Attempt a real setup end to end, starting with Linear, and mark what was tested.
2. Have a person review each example guide.
3. Add the Skeptic step and measure it against claims known to be wrong.
4. Re-check saved guides on a schedule, and show what changed.
5. Watch three developers use a guide without help.
