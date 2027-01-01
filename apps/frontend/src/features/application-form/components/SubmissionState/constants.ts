import { Check, Clock, Hourglass, type LucideIcon } from "lucide-react"

import type { TermStatus } from "@/features/application-form/api/submissionStatus"

/** One state block per state the submission holds, in this order (Figma: Submission state). */
export const STATES = {
  CONFIRMED: {
    key: "confirmed",
    surface: "bg-status-success-bg",
    mark: "bg-status-success text-card",
    Icon: Check,
  },
  TO_EVALUATE: {
    key: "toEvaluate",
    surface: "bg-wash",
    mark: "border border-border bg-card text-muted-foreground",
    Icon: Hourglass,
  },
  WAITLISTED: {
    key: "waitlisted",
    surface: "bg-status-waitlist-bg",
    mark: "bg-card text-status-waitlist",
    Icon: Clock,
  },
} as const satisfies Partial<
  Record<
    TermStatus,
    {
      key: "confirmed" | "toEvaluate" | "waitlisted"
      surface: string
      mark: string
      Icon: LucideIcon
    }
  >
>
