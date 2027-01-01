import type { EmailDeliveryIssue } from "@/features/event-overview/api/email-delivery-issues"

export function EmailRecipient({ issue }: { issue: EmailDeliveryIssue }) {
  return (
    <div className="flex min-w-0 flex-col gap-1 wrap-anywhere">
      {issue.recipientName && <span className="font-semibold">{issue.recipientName}</span>}
      <span className={issue.recipientName ? "text-muted-foreground" : "font-semibold"}>
        {issue.recipient}
      </span>
    </div>
  )
}
