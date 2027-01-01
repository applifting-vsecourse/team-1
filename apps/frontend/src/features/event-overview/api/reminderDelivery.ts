export function reminderRefetchInterval({
  state,
}: {
  state: { data?: { hasPendingReminders: boolean } | undefined }
}) {
  return state.data?.hasPendingReminders ? 5_000 : false
}
