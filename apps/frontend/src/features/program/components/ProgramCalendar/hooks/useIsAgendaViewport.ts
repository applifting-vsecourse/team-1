import { useSyncExternalStore } from "react"

const AGENDA_QUERY = "(width < 48rem)"

function subscribeToAgendaViewport(onChange: () => void) {
  const query = window.matchMedia?.(AGENDA_QUERY)
  query?.addEventListener("change", onChange)
  return () => query?.removeEventListener("change", onChange)
}

const showAgenda = () => window.matchMedia?.(AGENDA_QUERY).matches ?? false

export function useIsAgendaViewport() {
  return useSyncExternalStore(subscribeToAgendaViewport, showAgenda, () => false)
}
