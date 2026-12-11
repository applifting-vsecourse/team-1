// Sentry configuration (docs/MONITORING.md). Imports nothing from Nest or Express: it runs
// in instrument.ts before they load, or the SDK couldn't instrument them.
import type { Event, NodeOptions } from "@sentry/nestjs"
import { redactDeep, redactUrl } from "./redact"

type Env = Record<string, string | undefined>

/**
 * Off without SENTRY_DSN (dev, tests, CI). The app handles personal and health data of
 * participants, often children, so nothing is collected automatically beyond the error, the
 * route and the timings: no bodies, headers, cookies, query strings, query parameters or local
 * variables. `scrubEvent` removes anything that slips through, and replaces the secret tokens of
 * public links in URLs (`redact.ts`).
 */
export function sentryOptions(env: Env): NodeOptions {
  const dsn = env.SENTRY_DSN || undefined
  const production = env.NODE_ENV === "production"
  return {
    dsn,
    enabled: Boolean(dsn),
    release: env.CI_COMMIT_SHA || undefined,
    environment: env.SENTRY_ENVIRONMENT || (production ? "production" : "development"),
    tracesSampleRate: sampleRate(env.SENTRY_TRACES_SAMPLE_RATE, production ? 0.2 : 1),
    // Traces as whole transactions, so beforeSendTransaction scrubs them; SDK 11 streams spans by
    // default and skips it.
    traceLifecycle: "static",
    dataCollection: {
      userInfo: false,
      cookies: false,
      httpHeaders: false,
      httpBodies: [],
      urlQueryParams: false,
      databaseQueryData: false,
      stackFrameVariables: false,
    },
    beforeSend: (event) => scrubEvent(event),
    beforeSendTransaction: (event) => scrubEvent(event),
  }
}

/** A rate from 0 to 1; anything else falls back to the default. */
export function sampleRate(value: string | undefined, fallback: number): number {
  const rate = value === undefined || value.trim() === "" ? NaN : Number(value)
  return rate >= 0 && rate <= 1 ? rate : fallback
}

/** Keeps only what identifies the error: no request content or tokens, only the user's ID. */
export function scrubEvent<T extends Event>(event: T): T {
  if (event.request) {
    const { method, url } = event.request
    event.request = { method, url: url && redactUrl(url) }
  }
  if (event.user) event.user = event.user.id === undefined ? {} : { id: event.user.id }
  for (const breadcrumb of event.breadcrumbs ?? []) {
    if (typeof breadcrumb.data?.url === "string")
      breadcrumb.data.url = redactUrl(breadcrumb.data.url)
  }
  return redactDeep(event)
}
