// What must never reach Sentry from the browser: the tokens of public links. Whoever has the link
// of an event, of a submitted application or a password reset can use it.

// API calls with a token in the path. Route templates (`:accessToken`, `$token`) are kept.
const SECRET_API_PATH =
  /(\/api\/public\/(?:events|applications)\/|\/api\/auth\/reset-password\/)[^/?#\s"':$[][^/?#\s"']*/g

// Pages whose path is the link itself; matched only at the start of a path, so that
// /organizer/events/<id> stays readable.
const SECRET_PAGE_PATH =
  /((?:^|(?<=[\s"'(]|\/\/[^/\s"']+))\/(?:apply\/confirmation|apply(?!\/confirmation\/)|events)\/)[^/?#\s"':$[][^/?#\s"']*/g

// Values of query parameters in any URL of a string (magic-link `?token=`, `?email=`); the names
// stay, so the reader still sees which parameters there were.
const QUERY_VALUE = /([?&][^=&#\s"'?]+=)[^&#\s"']*/g

// Attributes dropped whole: route parameters (the bare token itself), the user agent and the IP.
const DROPPED_KEY =
  /^(?:url\.path\.parameter\.|params\.)|^(?:user_agent\.original|http\.user_agent|client\.address|http\.client_ip|network\.peer\.address|net\.peer\.ip|net\.sock\.peer\.addr)$/

export const REDACTED = "[token]"
export const FILTERED = "[filtered]"

export function redactSecrets(text: string): string {
  return text
    .replace(SECRET_API_PATH, `$1${REDACTED}`)
    .replace(SECRET_PAGE_PATH, `$1${REDACTED}`)
    .replace(QUERY_VALUE, `$1${FILTERED}`)
}

/** A URL to report: secret path segments replaced, no query string (magic links) or fragment. */
export function redactUrl(url: string): string {
  return redactSecrets(url.split(/[?#]/)[0] ?? url)
}

/** Redacts every string (path tokens and query values) of a Sentry event or replay recording in place and drops route parameters, user agent and IP. */
export function redactDeep<T>(value: T): T {
  return walk(value, new WeakSet()) as T
}

function walk(value: unknown, seen: WeakSet<object>): unknown {
  if (typeof value === "string") return redactSecrets(value)
  if (typeof value !== "object" || value === null || seen.has(value) || Object.isFrozen(value)) {
    return value
  }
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
