/**
 * Logs errors React never sees (event handlers, timers, rejected promises). Sentry reports them
 * on its own (#1141). Call once at startup.
 */
export function installGlobalErrorHandlers(target: Window = window) {
  const onError = (event: ErrorEvent) => console.error(event.error ?? event.message)
  const onRejection = (event: PromiseRejectionEvent) => console.error(event.reason)

  target.addEventListener("error", onError)
  target.addEventListener("unhandledrejection", onRejection)

  return () => {
    target.removeEventListener("error", onError)
    target.removeEventListener("unhandledrejection", onRejection)
  }
}
