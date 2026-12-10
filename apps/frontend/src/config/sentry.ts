import * as Sentry from "@sentry/react"
import type { BrowserOptions, Event } from "@sentry/react"

import { env } from "@/config/env"

type Integrations = Extract<NonNullable<BrowserOptions["integrations"]>, unknown[]>
type Router = Parameters<typeof Sentry.tanstackRouterBrowserTracingIntegration>[0]

export type SentryConfig = {
  dsn?: string
  release?: string
  environment?: string
  tracesSampleRate?: string
  apiUrl: string
  production: boolean
}

/**
 * Sentry of the frontend (#1141, docs/MONITORING.md). Off without VITE_SENTRY_DSN. Applicants
 * fill in personal and health data of participants, often children, so nothing is collected
 * automatically beyond the error, the route and the timings; a replay is recorded only around an
 * error, with every text and input masked and media blocked.
 */
export function sentryOptions(config: SentryConfig, integrations: Integrations): BrowserOptions {
  const dsn = nonEmpty(config.dsn)
  return {
    dsn,
    enabled: Boolean(dsn),
    release: nonEmpty(config.release),
    environment: nonEmpty(config.environment) ?? (config.production ? "production" : "development"),
    integrations,
    tracesSampleRate: sampleRate(config.tracesSampleRate, config.production ? 0.2 : 1),
    // Trace headers only to our API, so a trace continues in the backend.
    tracePropagationTargets: [config.apiUrl],
    replaysSessionSampleRate: 0,
    replaysOnErrorSampleRate: 1,
    dataCollection: {
      userInfo: false,
      cookies: false,
      httpHeaders: false,
      httpBodies: [],
      urlQueryParams: false,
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

/** Keeps only what identifies the error: no query strings (magic-link tokens), only the user's ID. */
export function scrubEvent<T extends Event>(event: T): T {
  if (event.request) {
    const { url } = event.request
    event.request = { url: url && withoutQuery(url) }
  }
  if (event.user) event.user = event.user.id === undefined ? {} : { id: event.user.id }
  for (const breadcrumb of event.breadcrumbs ?? []) {
    for (const key of ["url", "from", "to"]) {
      const value: unknown = breadcrumb.data?.[key]
      if (typeof value === "string") breadcrumb.data![key] = withoutQuery(value)
    }
  }
  return event
}

function withoutQuery(url: string): string {
  return url.split(/[?#]/)[0] ?? url
}

function nonEmpty(value: string | undefined): string | undefined {
  return value?.trim() ? value : undefined
}

/** Call once at startup, before the app renders. */
export function initSentry(router: Router): void {
  Sentry.init(
    sentryOptions(
      {
        dsn: env.VITE_SENTRY_DSN,
        release: env.VITE_SENTRY_RELEASE,
        environment: env.VITE_SENTRY_ENVIRONMENT,
        tracesSampleRate: env.VITE_SENTRY_TRACES_SAMPLE_RATE,
        apiUrl: env.VITE_API_URL,
        production: import.meta.env.PROD,
      },
      [
        Sentry.tanstackRouterBrowserTracingIntegration(router),
        Sentry.replayIntegration({ maskAllText: true, maskAllInputs: true, blockAllMedia: true }),
      ],
    ),
  )
}
