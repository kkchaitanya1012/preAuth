# OAuth endpoint check, 2026-12-23

Made by `npm run probe`. It calls each official MCP server without signing in, then reads the sign-in details the server publishes. No account was used, no client was registered and no secret is involved.

| App | Server | Answer without sign-in | Clients can register themselves | PKCE | How a client proves itself |
|---|---|---|---|---|---|
| Slack | https://mcp.slack.com/mcp | 401 | No | S256 | client_secret_post |
| Linear | https://mcp.linear.app/mcp | 401 | Yes | S256 | client_secret_basic, client_secret_post, none |
| Swiggy | https://mcp.swiggy.com/food | 401 | Yes | S256 | none, client_secret_post, client_secret_basic |
| WhatsApp | https://mcp.facebook.com/whatsapp_business_tools | 401 | Yes | S256 | none |
| Notion | https://mcp.notion.com/mcp | 401 | Yes | S256 | client_secret_basic, client_secret_post, none, private_key_jwt |

401 is the expected answer: the server exists and asks for sign-in. "No" means the published details name no registration endpoint, so a developer must create an app first.

This does not show that a sign-in, an approval or a tool call works. Those need an account and were not attempted.
