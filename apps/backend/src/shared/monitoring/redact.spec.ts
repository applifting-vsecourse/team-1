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
