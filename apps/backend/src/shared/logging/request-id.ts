import { randomUUID } from "node:crypto"
import * as Sentry from "@sentry/nestjs"
import type { NextFunction, Request, Response } from "express"

export const REQUEST_ID_HEADER = "x-request-id"

// Letters, digits and . _ : - only, so a caller can't inject anything into the log line.
const SAFE_ID = /^[A-Za-z0-9._:-]{1,128}$/

/** The caller's `x-request-id` when it is safe to log, otherwise a new UUID. */
export function resolveRequestId(
  header: string | string[] | undefined,
  generate: () => string = randomUUID,
): string {
  return typeof header === "string" && SAFE_ID.test(header) ? header : generate()
}

/**
 * First middleware of the app (#1142): gives every request an ID, also BetterAuth's, returns it
 * in `x-request-id` and tags the request's Sentry events with it, so an error in Sentry leads
 * to the request's lines in the log (pino-http reads `req.id`).
 */
export function requestIdMiddleware(
  request: Request,
  response: Response,
  next: NextFunction,
): void {
  const id = resolveRequestId(request.headers[REQUEST_ID_HEADER])
  ;(request as Request & { id: string }).id = id
  response.setHeader(REQUEST_ID_HEADER, id)
  Sentry.getIsolationScope().setTag("request_id", id)
  next()
}
