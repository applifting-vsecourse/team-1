/**
 * The session request answered with an error. A gateway error during a deploy has no JSON
 * body, so BetterAuth gives no message; the status is the only clue left for Sentry.
 */
export class SessionLoadError extends Error {
  readonly status: number

  constructor(status: number, message?: string) {
    super(`${message ?? "Failed to load the session"} (HTTP ${status})`)
    this.name = "SessionLoadError"
    this.status = status
  }
}

/**
 * A failure that may pass by itself: the server is restarting (5xx), the request timed out
 * (408) or never got an answer (fetch rejects with a TypeError). A 404 counts too: a signed-out
 * visitor gets an empty session, so it can only come from the proxy while it has no backend to
 * route to. A rate limit (429) is left out: its window outlasts the retries, which would only
 * extend it.
 */
export function isPassingSessionError(error: Error): boolean {
  if (error instanceof SessionLoadError) {
    return error.status >= 500 || error.status === 404 || error.status === 408
  }
  return error instanceof TypeError
}
