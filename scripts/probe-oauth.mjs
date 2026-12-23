// Asks each official MCP server, without signing in, how a client would connect. Read-only: it registers nothing.
// Usage: npm run probe
import { writeFile } from "node:fs/promises";

const servers = {
  Slack: "https://mcp.slack.com/mcp",
  Linear: "https://mcp.linear.app/mcp",
  Swiggy: "https://mcp.swiggy.com/food",
  WhatsApp: "https://mcp.facebook.com/whatsapp_business_tools",
  Notion: "https://mcp.notion.com/mcp",
};
const get = (url, init) => fetch(url, { signal: AbortSignal.timeout(15_000), ...init });
/** The first message of every MCP session. Without a token, a server that needs sign-in must refuse it. */
const hello = {
  method: "POST",
  headers: { "content-type": "application/json", accept: "application/json, text/event-stream" },
  body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "oauth-check", version: "1" } } }),
};
const json = async (url) => {
  const res = await get(url).catch(() => null);
  return res?.ok ? res.json().catch(() => null) : null;
};

async function probe([name, server]) {
  const res = await get(server, hello).catch(() => null);
  if (!res) return `| ${name} | ${server} | no answer | | | |`;
  const { origin, pathname } = new URL(server);
  const pointer = res.headers.get("www-authenticate")?.match(/resource_metadata="([^"]+)"/)?.[1];
  const resource = (pointer && (await json(pointer))) ?? {};
  const issuer = new URL(resource.authorization_servers?.[0] ?? origin);
  const known = "/.well-known/oauth-authorization-server";
  const path = issuer.pathname === "/" ? "" : issuer.pathname;
  const auth = (await json(issuer.origin + known + path)) ?? (await json(origin + known)) ?? (await json(origin + known + pathname));
  return `| ${name} | ${server} | ${res.status} | ${auth ? (auth.registration_endpoint ? "Yes" : "No") : "Not published"} | ${auth?.code_challenge_methods_supported?.join(", ") ?? "Not published"} | ${auth?.token_endpoint_auth_methods_supported?.join(", ") ?? "Not published"} |`;
}

const rows = await Promise.all(Object.entries(servers).map(probe));
const day = new Date().toISOString().slice(0, 10);
const report = `# OAuth endpoint check, ${day}

Made by \`npm run probe\`. It calls each official MCP server without signing in, then reads the sign-in details the server publishes. No account was used, no client was registered and no secret is involved.

| App | Server | Answer without sign-in | Clients can register themselves | PKCE | How a client proves itself |
|---|---|---|---|---|---|
${rows.join("\n")}

401 is the expected answer: the server exists and asks for sign-in. "No" means the published details name no registration endpoint, so a developer must create an app first.

This does not show that a sign-in, an approval or a tool call works. Those need an account and were not attempted.
`;
await writeFile(`logs/${day}-oauth-endpoints.md`, report);
console.log(report);
