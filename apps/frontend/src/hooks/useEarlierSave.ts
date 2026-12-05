import { useState } from "react"
import { useIsMutating, type QueryKey } from "@tanstack/react-query"

/**
 * True while a save started before this component mounted (by a form left by browser Back) still
 * runs. A form copies the stored values when it mounts, so mounting it earlier would offer the old
 * ones and its save would overwrite the new ones. A save started later does not count.
 */
export function useEarlierSave(mutationKey: QueryKey) {
  const isSaving = useIsMutating({ mutationKey }) > 0
  const [isWaiting, setIsWaiting] = useState(isSaving)
  if (isWaiting && !isSaving) {
    setIsWaiting(false)
  }
  return isWaiting
}
