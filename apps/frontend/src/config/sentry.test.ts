import { describe, expect, it } from "vitest"

import {
  isReportable,
  replayOptions,
  sampleRate,
  scrubEvent,
  sentryOptions,
  withoutAttributes,
} from "@/config/sentry"
import { HTTPError } from "@/lib/api-client"
import { initChunkReload } from "@/lib/chunk-reload"
import { ForbiddenError } from "@/lib/errors"

const config = { apiUrl: "https://togena.example/api", production: true }

describe("sentryOptions", () => {
  it("is off without a DSN", () => {
    expect(sentryOptions(config, []).enabled).toBe(false)
    expect(sentryOptions({ ...config, dsn: "" }, []).enabled).toBe(false)
  })

  it("sends the release and environment, and trace headers only to the API", () => {
    const options = sentryOptions(
      {
        ...config,
        dsn: "https://k@o1.ingest.de.sentry.io/2",
        release: "abc",
        environment: "staging",
      },
      [],
    )

    expect(options).toMatchObject({
      enabled: true,
      release: "abc",
      environment: "staging",
      tracePropagationTargets: ["https://togena.example/api"],
    })
  })

  it("records a replay only around an error and collects no personal data", () => {
    const options = sentryOptions(config, [])

    expect(options.replaysSessionSampleRate).toBe(0)
    expect(options.replaysOnErrorSampleRate).toBe(1)
    expect(options.dataCollection).toEqual({
      userInfo: false,
      cookies: false,
      httpHeaders: false,
      httpBodies: [],
      urlQueryParams: false,
    })
    expect(replayOptions).toMatchObject({
      maskAllText: true,
      maskAllInputs: true,
      blockAllMedia: true,
    })
    expect(replayOptions.maskAttributes).toEqual(
      expect.arrayContaining(["aria-label", "title", "href"]),
    )
  })

  it("sends traces as transactions, so that beforeSendTransaction scrubs them", () => {
    expect(sentryOptions(config, []).traceLifecycle).toBe("static")
  })

  it("samples a fifth of the traces in production unless set", () => {
    expect(sentryOptions(config, []).tracesSampleRate).toBe(0.2)
    expect(sentryOptions({ ...config, production: false }, []).tracesSampleRate).toBe(1)
    expect(sampleRate("0.5", 0.2)).toBe(0.5)
    expect(sampleRate("2", 0.2)).toBe(0.2)
  })
})

describe("scrubEvent", () => {
  it("drops headers and query strings of the request and keeps only the user's ID", () => {
    const event = scrubEvent({
      type: undefined,
      request: {
        url: "https://togena.example/magic-link?token=secret",
        headers: { "User-Agent": "x", Referer: "https://togena.example/?email=a@b.cz" },
      },
      user: { id: "u1", email: "eva@example.cz", ip_address: "{{auto}}" },
    })

    expect(event.request).toEqual({ url: "https://togena.example/magic-link" })
    expect(event.user).toEqual({ id: "u1" })
  })

  it("drops query strings of navigation and fetch breadcrumbs", () => {
    const event = scrubEvent({
      type: undefined,
      breadcrumbs: [
        { category: "navigation", data: { from: "/a?token=1", to: "/b#x" } },
        {
          category: "fetch",
          data: { url: "https://togena.example/api/x?email=a", status_code: 500 },
        },
      ],
    })

    expect(event.breadcrumbs?.map((b) => b.data)).toEqual([
      { from: "/a", to: "/b" },
      { url: "https://togena.example/api/x", status_code: 500 },
    ])
  })

  it("hides the tokens of public links in the page, breadcrumbs and route parameters", () => {
    const event = scrubEvent({
      type: "transaction",
      transaction: "/apply/confirmation/$accessToken",
      request: { url: "https://togena.example/apply/confirmation/secret-1?x=1" },
      breadcrumbs: [
        { category: "navigation", data: { from: "/events/secret-2", to: "/apply/secret-3" } },
        {
          category: "fetch",
          data: { url: "https://togena.example/api/public/applications/secret-1" },
        },
      ],
      contexts: {
        trace: {
          trace_id: "t",
          span_id: "s",
          data: { "url.path.parameter.accessToken": "secret-1", "params.accessToken": "secret-1" },
        },
      },
    })

    expect(JSON.stringify(event)).not.toMatch(/secret-/)
    expect(event.transaction).toBe("/apply/confirmation/$accessToken")
    expect(event.request?.url).toBe("https://togena.example/apply/confirmation/[token]")
    expect(event.breadcrumbs?.map((b) => b.data)).toEqual([
      { from: "/events/[token]", to: "/apply/[token]" },
      { url: "https://togena.example/api/public/applications/[token]" },
    ])
  })
})

describe("isReportable", () => {
  const httpError = (status: number): HTTPError =>
    new HTTPError(
      new Response(null, { status }),
      new Request("https://togena.example/api/x"),
      {} as ConstructorParameters<typeof HTTPError>[2],
    )

  it("doesn't report a missing permission or a 4xx of the API", () => {
    expect(isReportable(new ForbiddenError())).toBe(false)
    expect(isReportable(httpError(404))).toBe(false)
  })

  it("reports a missing chunk only when reloading the page didn't help", () => {
    const error = new TypeError("Importing a module script failed.")
    sessionStorage.clear()
    initChunkReload("build-a")
    sessionStorage.setItem(`tanstack_router_reload:${error.message}`, "1")
    expect(isReportable(error)).toBe(false)

    initChunkReload("build-a")
    expect(isReportable(error)).toBe(true)
    sessionStorage.clear()
  })

  it("reports a 5xx and anything unexpected", () => {
    expect(isReportable(httpError(503))).toBe(true)
    expect(isReportable(new TypeError("x is undefined"))).toBe(true)
  })
})

describe("withoutAttributes", () => {
  it("drops the attributes of a click breadcrumb, which can carry a name", () => {
    const breadcrumb = withoutAttributes({
      category: "ui.click",
      message: 'div.row > button.select[aria-label="Vybrat Jana Nováka"]',
    })

    expect(breadcrumb.message).toBe("div.row > button.select")
  })
})
