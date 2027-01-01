import { Alert, AlertDescription } from "@/components/ui/alert"

import { isCapacityExceeded } from "@/features/event-overview/lib/manual-application"

/** Why the save failed. A full term is not shown here: it opens the capacity step instead. */
export function ManualSaveError({ error }: { error: Error | null }) {
  return error && !isCapacityExceeded(error) ? (
    <Alert variant="destructive">
      <AlertDescription>{error.message}</AlertDescription>
    </Alert>
  ) : null
}
