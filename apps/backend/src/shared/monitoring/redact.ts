// What must never leave the app in a log line or a Sentry event. Pure, so that instrument.ts and
// the logger can both use it before Nest loads.

// Path segments that are credentials: whoever has the public link of an event, the access link of
// an application or a password reset link can use it, and whoever has a heartbeat URL (Better
// Stack, healthchecks.io) can ping the monitor. Route templates (`:accessToken`) are kept.
const SECRET_PATH =
  /(\/api\/public\/(?:events|applications)\/|\/api\/auth\/reset-password\/|\/api\/v1\/heartbeat\/|\/\/hc-ping\.com\/)[^/?#\s"':[][^/?#\s"']*/g

// Values of query parameters in any URL of a string (magic-link `?token=`, `?email=`); the names
// stay, so the reader still sees which parameters there were.
const QUERY_VALUE = /([?&][^=&#\s"'?]+=)[^&#\s"']*/g

// Attributes dropped whole: route parameters (the bare token itself), the user agent and the IP.
const DROPPED_KEY =
  /^(?:url\.path\.parameter\.|params\.)|^(?:user_agent\.original|http\.user_agent|client\.address|http\.client_ip|network\.peer\.address|net\.peer\.ip|net\.sock\.peer\.addr)$/

export const REDACTED = "[token]"
export const FILTERED = "[filtered]"

// The heartbeat token is masked by the configured URL, not by a host: healthchecks.io also pings
// on hchk.io and a self-hosted instance has any host. Read from process.env like instrument.ts,
// since the logger and Sentry run before the Nest config exists.
let heartbeat: { url: string | undefined; pattern: RegExp | undefined } = {
  url: undefined,
  pattern: undefined,
}

function heartbeatPattern(): RegExp | undefined {
  const url = process.env.WAITLIST_EXPIRY_HEARTBEAT_URL
  if (heartbeat.url !== url) heartbeat = { url, pattern: buildHeartbeatPattern(url) }
  return heartbeat.pattern
}

// The whole path is the secret (`/<uuid>`, `/ping/<key>/<slug>`); `/fail` and a trailing slash may
// follow it. Unset, empty, unparseable or path-less URLs yield no pattern: an empty pattern would
// match everything.
function buildHeartbeatPattern(url: string | undefined): RegExp | undefined {
  if (!url?.trim()) return undefined
  let path: string
  try {
    path = new URL(url.trim()).pathname.replace(/\/+$/, "")
  } catch {
    return undefined
  }
  if (!path) return undefined
  const escaped = path.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
  return new RegExp(`${escaped}(?![^/?#\\s"'])`, "g")
}

export function redactSecrets(text: string): string {
  // The configured path goes first: SECRET_PATH would rewrite its first segment when it starts
  // like one of the prefixes, and the whole path would then no longer match.
  const pattern = heartbeatPattern()
  const masked = pattern ? text.replace(pattern, `/${REDACTED}`) : text
  return masked.replace(SECRET_PATH, `$1${REDACTED}`).replace(QUERY_VALUE, `$1${FILTERED}`)
}

/** A URL to log or report: secret path segments replaced, no query string (magic links) or fragment. */
export function redactUrl(url: string): string {
  return redactSecrets(url.split(/[?#]/)[0] ?? url)
}

/** Redacts every string (path tokens and query values) of a Sentry event in place and drops route parameters, user agent and IP. */
export function redactDeep<T>(value: T): T {
  return walk(value, new WeakSet()) as T
}

function walk(value: unknown, seen: WeakSet<object>): unknown {
  if (typeof value === "string") return redactSecrets(value)
  if (typeof value !== "object" || value === null || seen.has(value) || Object.isFrozen(value))
    return value
  seen.add(value)
  if (Array.isArray(value)) {
    value.forEach((item: unknown, index) => (value[index] = walk(item, seen)))
    return value
  }
  const prototype: unknown = Object.getPrototypeOf(value)
  if (prototype !== Object.prototype && prototype !== null) return value
  const record = value as Record<string, unknown>
  for (const key of Object.keys(record)) {
    if (DROPPED_KEY.test(key)) delete record[key]
    else record[key] = walk(record[key], seen)
  }
  return value
}
