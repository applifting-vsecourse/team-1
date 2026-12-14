import * as Sentry from "@sentry/react"
import type { Breadcrumb, BrowserOptions, Event } from "@sentry/react"

import { env } from "@/config/env"
import { redactDeep, redactUrl } from "@/config/redact"
import { HTTPError } from "@/lib/api-client"
import { isReloadingAfter } from "@/lib/chunk-reload"
import { ForbiddenError } from "@/lib/errors"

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
 * Sentry of the frontend (docs/MONITORING.md). Off without VITE_SENTRY_DSN. Applicants
 * fill in personal and health data of participants, often children, so nothing is collected
 * automatically beyond the error, the route and the timings; a replay is recorded only around an
 * error, with every text and input masked and media blocked. The tokens of public links are
 * replaced in events, replays and their recordings (`redact.ts`).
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
    // Traces as whole transactions, so beforeSendTransaction scrubs them; SDK 11 streams spans by
    // default and skips it.
    traceLifecycle: "static",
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
    beforeSend: (event, hint) => (isReportable(hint.originalException) ? scrubEvent(event) : null),
    beforeBreadcrumb: (breadcrumb) => withoutAttributes(breadcrumb),
    beforeSendTransaction: (event) => scrubEvent(event),
  }
}

/** A rate from 0 to 1; anything else falls back to the default. */
export function sampleRate(value: string | undefined, fallback: number): number {
  const rate = value === undefined || value.trim() === "" ? NaN : Number(value)
  return rate >= 0 && rate <= 1 ? rate : fallback
}

/**
 * Whether an error goes to Sentry: not the answers the app expects, a 4xx of the API or a missing
 * permission (`ForbiddenError`), which the app shows to the user; nor a chunk gone after a deploy
 * while the router is reloading the page to get the new one.
 */
export function isReportable(error: unknown): boolean {
  if (error instanceof ForbiddenError || isReloadingAfter(error)) return false
  if (error instanceof HTTPError) return error.response.status >= 500
  return true
}

/**
 * A click or input breadcrumb names the element by its CSS path; its attributes (`aria-label`,
 * `title`) can carry a participant's name, so only tags, IDs and classes stay.
 */
export function withoutAttributes(breadcrumb: Breadcrumb): Breadcrumb {
  if (breadcrumb.category?.startsWith("ui.") && breadcrumb.message) {
    breadcrumb.message = breadcrumb.message.replace(/\[[^\]]*\]/g, "")
  }
  return breadcrumb
}

/** Keeps only what identifies the error: no query strings or link tokens, only the user's ID. */
export function scrubEvent<T extends Event>(event: T): T {
  if (event.request) {
    const { url } = event.request
    event.request = { url: url && redactUrl(url) }
  }
  if (event.user) event.user = event.user.id === undefined ? {} : { id: event.user.id }
  for (const breadcrumb of event.breadcrumbs ?? []) {
    for (const key of ["url", "from", "to"]) {
      const value: unknown = breadcrumb.data?.[key]
      if (typeof value === "string") breadcrumb.data![key] = redactUrl(value)
    }
  }
  return redactDeep(event)
}

function nonEmpty(value: string | undefined): string | undefined {
  return value?.trim() ? value : undefined
}

/** Every text, input and medium of a replay is hidden. */
export const replayOptions = {
  maskAllText: true,
  maskAllInputs: true,
  blockAllMedia: true,
  // Attributes are not text: links carry e-mails and phones (mailto:, tel:) and labels carry
  // names, so they are masked too.
  maskAttributes: ["title", "placeholder", "aria-label", "alt", "href"],
  // Links and navigations in the recording carry page URLs.
  beforeAddRecordingEvent: (event) => redactDeep(event),
} satisfies Parameters<typeof Sentry.replayIntegration>[0]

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
        Sentry.replayIntegration(replayOptions),
      ],
    ),
  )
  // A replay is sent without beforeSend; its list of visited URLs is cleaned here.
  Sentry.getClient()?.on("preprocessEvent", (event) => {
    if (event.type === "replay_event") redactDeep(event)
  })
}
