import { NewEmailJob } from "@/core/email/queue/email-job.repository"
import { ChangeRequestStatusProps } from "@/core/email/templates/change-request-status"
import { DocumentReturnedEmailProps } from "@/core/email/templates/document-returned"
import { PaymentCorrectionEmailProps } from "@/core/email/templates/payment-correction"
import { PaymentOverdueProps } from "@/core/email/templates/payment-overdue"
import { PaymentReceivedEmailProps } from "@/core/email/templates/payment-received"
import {
  ApplicationChange,
  SubmissionConfirmation,
  TermCancelledNotice,
} from "@/modules/participants/domain/submission-confirmation"

/** E-mail no. 8 (US-117) as the payments module hands it over. */
export type PaymentReceivedMessage = { email: string; accessToken: string } & Omit<
  PaymentReceivedEmailProps,
  "confirmationUrl"
>

/** E-mail no. 16 as the payments module hands it over; the link is built at the first attempt. */
export type PaymentCorrectionMessage = { email: string; accessToken: string } & Omit<
  PaymentCorrectionEmailProps,
  "confirmationUrl"
>

/** E-mail no. 14 as the payments module hands it over; the link is built at the first attempt. */
export type PaymentOverdueMessage = { email: string; accessToken: string } & Omit<
  PaymentOverdueProps,
  "applicationUrl"
>

/** The e-mail about a document the organizer returned; the link is built at the first attempt. */
export type DocumentReturnedMessage = { email: string; accessToken: string } & Omit<
  DocumentReturnedEmailProps,
  "applicationUrl"
>

/**
 * The e-mails an action puts in the queue instead of sending them in the request (#737).
 * `basis` is what the message announces: when it no longer holds, the message is not sent.
 */
export type QueuedEmail =
  | {
      template: "APPLICATION_CHANGE"
      data: ApplicationChange
      /** Older approval jobs carry the term snapshot in `data` without a separate basis. */
      basis?:
        | { statusChangeId: string }
        | { applicationId: string; organizationId: string; statusChangeId?: never }
    }
  | { template: "TERM_CANCELLED"; data: TermCancelledNotice }
  | {
      template: "PAYMENT_RECEIVED"
      data: PaymentReceivedMessage
      /** `settledTermIds` are application terms. */
      basis: { receiptId: string; settledTermIds: string[] }
    }
  // What these announce stays true, so there is no `basis` to check before sending.
  | { template: "SUBMISSION_CONFIRMATION"; data: SubmissionConfirmation }
  | { template: "CHANGE_REQUEST_STATUS"; data: { email: string } & ChangeRequestStatusProps }
  | { template: "PAYMENT_CORRECTION"; data: PaymentCorrectionMessage }
  | {
      template: "DOCUMENT_RETURNED"
      data: DocumentReturnedMessage
      /** Moot once the participant uploaded the document again before the message went out. */
      basis: { applicationId: string; eventDocumentId: string; decidedAt: string }
    }
  | {
      template: "PAYMENT_OVERDUE"
      data: PaymentOverdueMessage
      /**
       * `termIds` are application terms in the order of `data.terms`. The reminder is moot once none
       * of them owes anything, or when the organizer switched reminders off. `claimedAt` marks the
       * reservation (`paymentReminderSentAt`) this job holds.
       */
      basis: {
        termIds: string[]
        applicationId: string
        organizationId: string
        claimedAt: string
        isAutomatic: boolean
      }
    }

export function queuedEmailJob(
  about: { organizationId: string; eventId: string; applicationId: string },
  dedupeKey: string,
  { template, ...payload }: QueuedEmail,
): NewEmailJob {
  return {
    ...about,
    dedupeKey,
    template,
    recipient: payload.data.email,
    locale: payload.data.locale,
    data: payload,
  }
}
