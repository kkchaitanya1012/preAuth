import { describe, expect, it } from "vitest";
import { isOfficial, normaliseDomain, publicUrl } from "@/lib/net";
import { actionIds, guideSlug, overviewSlug, parseSlug } from "@/lib/slug";

describe("publicUrl", () => {
  it.each([
    "http://localhost/", "http://127.0.0.1/", "http://2130706433/", "http://0x7f.1/", "http://[::1]/", "http://169.254.169.254/latest",
    "http://10.0.0.1/", "http://metadata.google.internal/", "http://printer.local/", "file:///etc/passwd", "javascript:alert(1)",
    "https://user:pass@example.com/", "https://example.com:8080/", "http://intranet/", "https://8.8.8.8/", "nonsense",
  ])("refuses %s", (u) => expect(publicUrl(u)).toBeNull());
  it("accepts ordinary pages", () => expect(publicUrl("https://docs.slack.dev/x#y")?.href).toBe("https://docs.slack.dev/x"));
});

describe("isOfficial", () => {
  it.each([
    ["https://docs.slack.dev/ai/", "slack.com", true],
    ["https://mcp.swiggy.com/builders/", "swiggy.com", true],
    ["https://learn.microsoft.com/en-us/linkedin/marketing/x", "linkedin.com", true],
    ["https://learn.microsoft.com/en-us/azure/x", "linkedin.com", false],
    ["https://swiggy.com.evil.com/", "swiggy.com", false],
    ["https://evilswiggy.com/", "swiggy.com", false],
    ["https://community.spotify.com/t5/x", "spotify.com", false],
    ["https://support.google.com/mail/thread/123", "gmail.com", false],
    ["https://github.com/slackapi/x/wiki", "github.com", false],
    ["https://other.vercel.app/", "mine.vercel.app", false],
    ["https://developers.facebook.com/documentation/mcp/x", "whatsapp.com", true],
    ["https://developers.facebook.com/community/threads/1", "whatsapp.com", false],
    ["https://developers.facebook.com/docs/x", "slack.com", false],
  ])("%s for %s is %s", (u, d, want) => expect(isOfficial(u, d)).toBe(want));
});

describe("slug", () => {
  it("round-trips and keeps similar domains apart", () => {
    const s = guideSlug("https://www.Swiggy.com/x", ["order-food"], "customers");
    expect(s).toBe("swiggy.com_order-food_customers");
    expect(parseSlug(s)).toEqual({ domain: "swiggy.com", guide: { actions: ["order-food"], audience: "customers" } });
    expect(parseSlug(overviewSlug("Swiggy.com"))).toEqual({ domain: "swiggy.com", guide: null });
    expect(guideSlug("a-b.com", ["read"], "me")).not.toBe(guideSlug("a.b.com", ["read"], "me"));
    expect(guideSlug("x.com", ["send", "read", "send"], "me")).toBe("x.com_read.send_me");
    expect(parseSlug("x.com_read.send_me")?.guide?.actions).toEqual(["read", "send"]);
  });
  it("makes safe, unique action ids", () => {
    expect(actionIds(["Read messages", "Read  messages!", "読む", "../../x_y"])).toEqual(["read-messages", "read-messages-2", "action", "x-y"]);
    const long = actionIds(["a".repeat(60), "a".repeat(60)]);
    expect(new Set(long).size).toBe(2);
    for (const id of long) expect(parseSlug(guideSlug("x.com", [id], "me"))).not.toBeNull();
  });
  it.each(["", "x.com_send.read_me", "x.com_read.read_me", "x.com_read._me", "x.com_Read_me", "x.com_read", "swiggy.com_read_everyone", "WWW.x.com_read_me", "x.com_read_me_y", "../x_read_me"])("rejects %j", (s) =>
    expect(parseSlug(s)).toBeNull());
  it("normalises domains", () => expect(normaliseDomain("Example.com/a?b")).toBe("example.com"));
});
