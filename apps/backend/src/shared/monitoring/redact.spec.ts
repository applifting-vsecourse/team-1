import { FILTERED, redactDeep, REDACTED, redactSecrets, redactUrl } from "./redact"

describe("redactUrl", () => {
  it.each([
    ["/api/public/applications/abc123", `/api/public/applications/${REDACTED}`],
    ["/api/public/events/abc123", `/api/public/events/${REDACTED}`],
    ["/api/public/events/abc123/page?lang=cs", `/api/public/events/${REDACTED}/page`],
    ["/api/public/events/abc123/applications", `/api/public/events/${REDACTED}/applications`],
    ["/api/auth/reset-password/abc123?callbackURL=x", `/api/auth/reset-password/${REDACTED}`],
    [
      "https://togena.example/api/public/applications/abc123#top",
      `https://togena.example/api/public/applications/${REDACTED}`,
    ],
    [
      "https://uptime.betterstack.com/api/v1/heartbeat/abc123/fail",
      `https://uptime.betterstack.com/api/v1/heartbeat/${REDACTED}/fail`,
    ],
    ["https://hc-ping.com/abc123", `https://hc-ping.com/${REDACTED}`],
  ])("hides the token in %s", (url, expected) => {
    expect(redactUrl(url)).toBe(expected)
  })

  it("keeps paths without a secret and route templates", () => {
    expect(redactUrl("/api/public/catalog")).toBe("/api/public/catalog")
    expect(redactUrl("/api/organizer/events/42/applications")).toBe(
      "/api/organizer/events/42/applications",
    )
    expect(redactSecrets("GET /api/public/applications/:accessToken")).toBe(
      "GET /api/public/applications/:accessToken",
    )
  })
})

describe("configured heartbeat URL", () => {
  const original = process.env.WAITLIST_EXPIRY_HEARTBEAT_URL
  afterEach(() => {
    if (original === undefined) delete process.env.WAITLIST_EXPIRY_HEARTBEAT_URL
    else process.env.WAITLIST_EXPIRY_HEARTBEAT_URL = original
  })

  it.each([
    "https://hchk.io/abc123def456",
    "https://hchk.io/abc123def456/",
    "https://hc.example.org/ping/abc123def456/my-slug",
    // Starts like a SECRET_PATH prefix, with the credential only in a later segment.
    "https://hc.example.org/api/v1/heartbeat/team/abc123def456",
  ])("masks the token of %s on any host, with /fail, a query and a slash", (configured) => {
    process.env.WAITLIST_EXPIRY_HEARTBEAT_URL = configured
    for (const url of [
      configured,
      `${configured.replace(/\/$/, "")}/fail`,
      `${configured}?create=1`,
    ]) {
      const out = redactUrl(url)
      expect(out).not.toContain("abc123def456")
      expect(out).not.toContain("my-slug")
      expect(out).toContain(`/${REDACTED}`)
    }
    expect(redactSecrets(`ping ${configured.replace(/\/$/, "")}/fail failed`)).toBe(
      `ping ${new URL(configured).origin}/${REDACTED}/fail failed`,
    )
  })

  it.each([undefined, "", "   ", "not a url", "https://hchk.io", "https://hchk.io/"])(
    "masks nothing extra when the URL is %j",
    (configured) => {
      if (configured === undefined) delete process.env.WAITLIST_EXPIRY_HEARTBEAT_URL
      else process.env.WAITLIST_EXPIRY_HEARTBEAT_URL = configured
      expect(redactSecrets("GET /api/public/catalog hchk.io/ x")).toBe(
        "GET /api/public/catalog hchk.io/ x",
      )
    },
  )
})

describe("redactDeep", () => {
  it("redacts every string of an event and drops route parameters", () => {
    const event = {
      transaction: "GET /api/public/applications/:accessToken",
      contexts: {
        trace: {
          data: {
            "url.full": "http://localhost/api/public/applications/abc123",
            "url.path.parameter.accessToken": "abc123",
            "params.accessToken": "abc123",
            "user_agent.original": "Mozilla/5.0",
            "client.address": "10.0.0.1",
            "http.route": "/api/public/applications/:accessToken",
          },
        },
      },
      spans: [
        { description: "GET http://localhost/api/public/events/abc123/page" },
        { description: "GET http://localhost/api/participant/magic-link?token=abc123" },
      ],
    }

    redactDeep(event)

    expect(JSON.stringify(event)).not.toContain("abc123")
    expect(event.contexts.trace.data).toEqual({
      "url.full": `http://localhost/api/public/applications/${REDACTED}`,
      "http.route": "/api/public/applications/:accessToken",
    })
    expect(event.spans[0].description).toBe(
      `GET http://localhost/api/public/events/${REDACTED}/page`,
    )
    expect(event.spans[1].description).toBe(
      `GET http://localhost/api/participant/magic-link?token=${FILTERED}`,
    )
  })
})
