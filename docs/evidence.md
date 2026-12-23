# What was checked, corrected and left open

Checked on 23 December 2026. Labels used in the guides:

| Label | Meaning |
|---|---|
| Tested | We made the request ourselves and saw the result |
| Sourced | Code found the quote on the provider's own page |
| Community | A person reported it, for example in a GitHub issue |
| Unverified | Everything else, including quotes too weak to support the claim |

## 1. Every quote, checked by code

`npm run check:guide -- guides/<file>.json` opens each source again and looks for the quote.

| App | Overview | Guides |
|---|---|---|
| Slack | 42 of 42 | 42 of 42, 42 of 42 |
| WhatsApp | 29 of 29 | 29 of 29 |
| LinkedIn | 33 of 33 | 33 of 33 |
| Linear | 40 of 40 | 40 of 40, 40 of 40 |
| Swiggy | 35 of 35 | 32 of 32 |
| Notion | 40 of 40 | None yet |

A found quote proves the words are on the page. It does not prove that our sentence is a fair reading of them, which is why the next check exists.

## 2. A sample, read in context

13 claims that verdicts rest on were compared with the surrounding text on the live page. The comparison was done with Claude Code, not by a person. All 13 held.

| App | Claim | Result |
|---|---|---|
| Slack | Only Marketplace and internal apps can use the MCP server | Held |
| Slack | Listing needs 10 or more active workspaces | Held. Active means used in the past 28 days |
| Slack | `search:read` is on the list of scopes not to request | Held, but the list describes workflow scopes, so its effect on search is unclear |
| Linear | The MCP server lets clients register themselves | Held, and confirmed by the check below |
| Linear | An agent for other workspaces goes through the integration directory | Held |
| Swiggy | Production access is by invitation and reviewed | Held |
| Swiggy | You can build on localhost without approval | Held |
| WhatsApp | No App Review for your own business | Held |
| WhatsApp | Advanced access is required when other businesses use the app | Held |
| WhatsApp | A description and a recording are required for each permission | Held |
| WhatsApp | App Review takes about 24 hours on average | Held. It is an average, not a limit |
| LinkedIn | Only registered legal organizations, for commercial use | Held |
| LinkedIn | Development access is itself reviewed | Held |

## 3. Requests to the real servers

`npm run probe` contacts official MCP servers without signing in. The latest result is in [`logs/`](../logs/2026-12-23-oauth-endpoints.md).

| Server | Asks for sign-in | Clients can register themselves |
|---|---|---|
| Slack | Yes | No, you need your own Slack app |
| Linear | Yes | Yes |
| WhatsApp | Yes | Yes |
| Swiggy (food) | Yes | Yes |
| Notion | Yes | Yes |

"Yes" in the last column means the server publishes a registration address. No client was registered, so it does not show who is accepted.

## 4. Corrected along the way

| What was wrong | How it showed | What changed |
|---|---|---|
| Slack guides said the server address was not established | The request above answered it | Address added and marked Tested |
| Slack guides called "no self-registration" unconfirmed | Slack's published sign-in details name no registration address | Now marked Tested |
| Swiggy's server address was unverified | The request above | Marked Tested for food orders |
| The first Linear guide for customers said Easy | Its claims covered only the developer's own workspace | The model is now told that "Easy" for customers needs a claim about people outside the company. The rerun says Unknown. Code does not enforce this yet |
| The first WhatsApp overview was empty | Meta's documents were treated as third-party | Meta's developer pages count as official for its own apps. The rerun found five actions |
| "My own company" showed Unknown too often | Approval by a workspace admin was read as a review by the provider | The two are now separate |
| The quote checker missed some real quotes | They were inside tables | Table text is now read correctly |

## 5. Not verified

- **No sign-in, app registration or approval was attempted.** Steps come from documentation. Nobody has followed a guide to the end.
- **No person has reviewed the guides.** Each page says so.
- **Hands-on times are estimates.** They are labelled that way.
- **How a new product reaches Slack's 10 workspaces** when its features depend on the MCP server.
- **Which Slack search scopes pass review.** Slack's server lists narrower ones such as `search:read.public`. The review guide does not mention them.
- **How long LinkedIn's review takes.** No official figure was found.
- **How customers connect through WhatsApp's MCP server** from a product of your own.
