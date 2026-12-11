import { describe, expect, it } from "vitest"

import { FILTERED, redactDeep, REDACTED, redactUrl } from "@/config/redact"

describe("redactUrl", () => {
  it.each([
    ["/apply/abc123", `/apply/${REDACTED}`],
    ["/apply/confirmation/abc123", `/apply/confirmation/${REDACTED}`],
    ["https://togena.example/events/abc123?lang=cs", `https://togena.example/events/${REDACTED}`],
    [
      "https://togena.example/api/public/events/abc123/page",
      `https://togena.example/api/public/events/${REDACTED}/page`,
    ],
    ["/api/auth/reset-password/abc123?callbackURL=x", `/api/auth/reset-password/${REDACTED}`],
  ])("hides the token in %s", (url, expected) => {
    expect(redactUrl(url)).toBe(expected)
  })

  it("keeps pages without a secret and route templates", () => {
    expect(redactUrl("/organizer/events/42/applications")).toBe("/organizer/events/42/applications")
    expect(redactUrl("https://togena.example/catalog")).toBe("https://togena.example/catalog")
    expect(redactUrl("/apply/$token")).toBe("/apply/$token")
    expect(redactUrl("/apply/confirmation/$accessToken")).toBe("/apply/confirmation/$accessToken")
  })
})

describe("redactDeep", () => {
  it("cleans a replay event and a recording event", () => {
    const replayEvent = {
      type: "replay_event",
      urls: [
        "https://togena.example/apply/abc123",
        "https://togena.example/participant/magic-link?token=magic&lang=cs",
      ],
    }
    const recordingEvent = {
      type: 4,
      data: { href: "https://togena.example/apply/confirmation/abc123", width: 360 },
    }

    redactDeep(replayEvent)
    redactDeep(recordingEvent)

    expect(replayEvent.urls).toEqual([
      `https://togena.example/apply/${REDACTED}`,
      `https://togena.example/participant/magic-link?token=${FILTERED}&lang=${FILTERED}`,
    ])
    expect(recordingEvent.data).toEqual({
      href: `https://togena.example/apply/confirmation/${REDACTED}`,
      width: 360,
    })
  })
})
