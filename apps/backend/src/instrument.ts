// Starts Sentry (#1141). main.ts imports this first, before Nest and Express load, so the SDK can
// instrument them; without SENTRY_DSN it stays off.
import * as Sentry from "@sentry/nestjs"
import { sentryOptions } from "./shared/monitoring/sentry-options"

Sentry.init(sentryOptions(process.env))
