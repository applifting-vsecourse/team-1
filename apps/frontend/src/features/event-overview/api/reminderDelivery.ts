export function reminderRefetchInterval({
  state,
}: {
  state: { data: { nextReminderAttemptInMs: number | null } | undefined; dataUpdatedAt: number }
}) {
  const delay = state.data?.nextReminderAttemptInMs
  if (delay == null) return false
  // The delay belongs to the last successful response. A failed refresh must not restart it.
  return Math.max(5_000, state.dataUpdatedAt + delay - Date.now())
}
