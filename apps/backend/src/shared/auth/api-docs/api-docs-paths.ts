import type { IncomingHttpHeaders } from "node:http"

/**
 * The maps of the whole API: Swagger (`main.ts`) with its JSON and YAML, and BetterAuth's own
 * reference (`openAPI` plugin). Only an admin account sees them (PM in #1000): nobody else gets
 * the list of endpoints, not even a signed-in organizer or participant.
 */
export const API_DOCS_PATHS = [
  "/api/docs",
  "/api/docs-json",
  "/api/docs-yaml",
  "/api/auth/reference",
  "/api/auth/open-api",
]

/**
 * The paths the handlers behind the guard may see. BetterAuth turns the raw URL into a `Request`,
 * which resolves `.`/`..` (also as `%2e`), reads `\` as `/` and so on, so `/api/auth/x/../reference`
 * reaches its reference: comparing the raw URL would let such a path past the guard. The second
 * candidate is decoded once more, in case a handler decodes `%2f` itself.
 */
export function candidatePaths(rawUrl: string): string[] {
  const resolved = resolvePath(rawUrl)
  return [resolved, resolvePath(decodeSafe(resolved))].map((path) =>
    path.replace(/\/{2,}/g, "/").toLowerCase(),
  )
}

function resolvePath(url: string): string {
  // An absolute-form target (`GET http://host/api/docs`): Express routes by its path.
  if (/^[a-z][a-z\d+.-]*:\/\//i.test(url)) return new URL(url).pathname
  // Leading slashes stripped first: `//host/x` would otherwise be read as another host.
  return new URL(`http://localhost/${url.replace(/^[/\\]+/, "")}`).pathname
}

function decodeSafe(value: string): string {
  try {
    return decodeURIComponent(value)
  } catch {
    return value
  }
}

/**
 * The URL BetterAuth's handler builds (`better-call/node`): `<X-Forwarded-Proto>://<Host>` + the
 * path. Both headers come from the client, so `Host: x/api/auth/reference?` moves the path the
 * handler routes by; the guard checks the path of that URL too. Null when it isn't a URL at all
 * (the handler then fails to build its `Request` as well).
 */
export function handlerUrl(rawUrl: string, headers: IncomingHttpHeaders): string | null {
  const proto = headers["x-forwarded-proto"] || "http"
  const url = `${String(proto)}://${String(headers[":authority"] || headers.host)}${rawUrl}`
  return URL.canParse(url) ? url : null
}

export function isApiDocsPath(rawUrl: string, handlerUrlOrNull: string | null = null): boolean {
  const paths = candidatePaths(rawUrl)
  if (handlerUrlOrNull) paths.push(...candidatePaths(new URL(handlerUrlOrNull).pathname))
  return paths.some((path) =>
    API_DOCS_PATHS.some((docs) => path === docs || path.startsWith(`${docs}/`)),
  )
}
