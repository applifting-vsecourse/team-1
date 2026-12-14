/**
 * A deploy removes the old build's chunks, so a tab still open on it fails to load the next page.
 * TanStack Router reloads the page then, but only once per tab and error message (it remembers
 * that under this key), and Safari's message is always the same: the next deploy would end on the
 * error page.
 */
const ROUTER_RELOAD_PREFIX = "tanstack_router_reload:"
const BUILD_KEY = "togena:build"

let reloadedBeforeStart = new Set<string>()

/**
 * Lets the router reload once per build instead of once per tab. A chunk that is missing in the
 * same build again still ends on the error page, so the page can't reload in a loop. Call once at
 * startup; `buildId` has to change with every build.
 */
export function initChunkReload(buildId: string): void {
  reloadedBeforeStart = new Set()
  withSessionStorage((storage) => {
    const keys = Object.keys(storage).filter((key) => key.startsWith(ROUTER_RELOAD_PREFIX))
    if (storage.getItem(BUILD_KEY) === buildId) {
      reloadedBeforeStart = new Set(keys)
      return
    }
    keys.forEach((key) => storage.removeItem(key))
    storage.setItem(BUILD_KEY, buildId)
  })
}

/**
 * Whether the router is reloading the page because of this error. React still gets the error
 * before the page is gone, though the user ends up on the page they wanted.
 */
export function isReloadingAfter(error: unknown): boolean {
  if (!(error instanceof Error)) return false
  const key = `${ROUTER_RELOAD_PREFIX}${error.message}`
  if (reloadedBeforeStart.has(key)) return false
  return withSessionStorage((storage) => storage.getItem(key) !== null) ?? false
}

/** Reading `sessionStorage` throws where the browser blocks site data. */
function withSessionStorage<T>(action: (storage: Storage) => T): T | undefined {
  try {
    return action(window.sessionStorage)
  } catch {
    return undefined
  }
}
