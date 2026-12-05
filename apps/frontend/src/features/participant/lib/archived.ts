import type { MyApplication } from "@/features/participant/api/applications"

/** An application whose every term is archived: over, so nothing is left to arrange. */
export function isFullyArchived(application: MyApplication): boolean {
  return (
    application.terms.length > 0 && application.terms.every(({ status }) => status === "ARCHIVED")
  )
}
