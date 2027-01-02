import { isISO8601 } from "class-validator"

export type PermanentBounce = {
  providerMessageId: string
  jobId?: string
  returnedAt: Date
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

/** The event time is when delivery failed. The nested timestamp belongs to the original send. */
export function permanentBounce(event: unknown, receivedAt: Date): PermanentBounce | null {
  if (!isRecord(event) || event.type !== "email.bounced" || !isRecord(event.data)) return null
  const { bounce, tags, email_id } = event.data
  if (!isRecord(bounce) || bounce.type !== "Permanent") return null
  // Resend can also report a suppressed address as a permanent bounce.
  if (typeof bounce.subType === "string" && /suppress/i.test(bounce.subType)) return null
  if (
    typeof email_id !== "string" ||
    !email_id ||
    typeof event.created_at !== "string" ||
    !isISO8601(event.created_at, { strict: true, strictSeparator: true }) ||
    !Number.isFinite(Date.parse(event.created_at))
  )
    return null
  return {
    providerMessageId: email_id,
    jobId:
      isRecord(tags) && typeof tags.togena_job_id === "string" ? tags.togena_job_id : undefined,
    // Clock skew must not make the bell point to a row the overview still considers future.
    returnedAt: new Date(Math.min(Date.parse(event.created_at), receivedAt.getTime())),
  }
}
