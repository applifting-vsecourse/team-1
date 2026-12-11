import type { ErrorEvent, Event } from "@sentry/nestjs"
import { sampleRate, scrubEvent, sentryOptions } from "./sentry-options"

describe("sentryOptions", () => {
  it("is off without a DSN", () => {
    expect(sentryOptions({}).enabled).toBe(false)
    expect(sentryOptions({ SENTRY_DSN: "" }).enabled).toBe(false)
  })

  it("sends the deployed commit as the release and the configured environment", () => {
    const options = sentryOptions({
      SENTRY_DSN: "https://key@o1.ingest.de.sentry.io/2",
      CI_COMMIT_SHA: "abc123",
      SENTRY_ENVIRONMENT: "staging",
      NODE_ENV: "production",
    })

    expect(options).toMatchObject({ enabled: true, release: "abc123", environment: "staging" })
  })

  it("samples every trace in development and a fifth in production unless set", () => {
    expect(sentryOptions({}).tracesSampleRate).toBe(1)
    expect(sentryOptions({ NODE_ENV: "production" }).tracesSampleRate).toBe(0.2)
    expect(
      sentryOptions({ NODE_ENV: "production", SENTRY_TRACES_SAMPLE_RATE: "0.5" }).tracesSampleRate,
    ).toBe(0.5)
  })

  it("sends traces as transactions, so that beforeSendTransaction scrubs them", () => {
    expect(sentryOptions({}).traceLifecycle).toBe("static")
  })

  it("collects no personal data automatically", () => {
    expect(sentryOptions({}).dataCollection).toEqual({
      userInfo: false,
      cookies: false,
      httpHeaders: false,
      httpBodies: [],
      urlQueryParams: false,
      databaseQueryData: false,
      stackFrameVariables: false,
    })
  })
})

describe("sampleRate", () => {
  it("accepts 0 to 1 and falls back otherwise", () => {
    expect(sampleRate("0", 0.2)).toBe(0)
    expect(sampleRate("1", 0.2)).toBe(1)
    expect(sampleRate(undefined, 0.2)).toBe(0.2)
    expect(sampleRate("", 0.2)).toBe(0.2)
    expect(sampleRate("1.5", 0.2)).toBe(0.2)
    expect(sampleRate("many", 0.2)).toBe(0.2)
  })
})

describe("scrubEvent", () => {
  it("removes the body, cookies, headers and query string of the request", () => {
    const event = scrubEvent({
      type: undefined,
      request: {
        method: "POST",
        url: "https://togena.example/api/participant/applications?email=eva@example.cz#x",
        data: { allergies: "peanuts" },
        cookies: { "better-auth.session_token": "secret" },
        headers: { authorization: "Bearer x", cookie: "a=b" },
        query_string: "email=eva@example.cz",
      },
    } as ErrorEvent)

    expect(event.request).toEqual({
      method: "POST",
      url: "https://togena.example/api/participant/applications",
    })
  })

  it("keeps only the user's ID", () => {
    const event = scrubEvent({
      type: undefined,
      user: { id: "u1", email: "eva@example.cz", ip_address: "10.0.0.1", username: "Eva" },
    } as ErrorEvent)

    expect(event.user).toEqual({ id: "u1" })
  })

  it("hides the token of a public link in the URL and in route parameters", () => {
    const event = scrubEvent({
      type: "transaction",
      transaction: "GET /api/public/applications/:accessToken",
      request: {
        method: "GET",
        url: "https://togena.example/api/public/applications/secret-token",
      },
      contexts: {
        trace: {
          trace_id: "t",
          span_id: "s",
          data: {
            "url.path.parameter.accessToken": "secret-token",
            "params.accessToken": "secret-token",
          },
        },
      },
      spans: [],
    } as Event)

    expect(JSON.stringify(event)).not.toContain("secret-token")
    expect(event.request?.url).toBe("https://togena.example/api/public/applications/[token]")
    expect(event.transaction).toBe("GET /api/public/applications/:accessToken")
  })

  it("drops the query string of breadcrumb URLs", () => {
    const event = scrubEvent({
      type: undefined,
      breadcrumbs: [
        { category: "http", data: { url: "https://x.example/a?token=1", status_code: 200 } },
      ],
    } as ErrorEvent)

    expect(event.breadcrumbs?.[0].data).toEqual({ url: "https://x.example/a", status_code: 200 })
  })
})
