import { useTranslation } from "react-i18next"

import { formatCzk } from "@/lib/money"

import type { MyApplication, MyApplicationTerm } from "@/features/participant/api/applications"
import { isFullyArchived } from "@/features/participant/lib/archived"

/** What a term's status means for the applicant, in one sentence; nothing for a plain one. */
export function TermNote({
  application,
  term,
}: {
  application: MyApplication
  term: MyApplicationTerm
}) {
  const { t } = useTranslation(["participant", "common"])
  const payment = application.paymentDetails?.terms.find(({ termId }) => termId === term.termId)
  const note =
    term.status === "WAITLISTED"
      ? t("detail.terms.waitlistNote")
      : term.status === "CANCELLED" || term.status === "TO_EVALUATE"
        ? t(`common:termPayment.note.${term.status}`)
        : term.status === "ARCHIVED"
          ? [
              isFullyArchived(application) ? null : t("detail.archivedText"),
              term.archivedOverpaymentCzk
                ? `${t("paymentStatus.OVERPAID")} · ${formatCzk(term.archivedOverpaymentCzk)}`
                : null,
            ]
              .filter(Boolean)
              .join(" ")
          : payment && payment.owedCzk < 0
            ? `${t("paymentStatus.OVERPAID")} · ${formatCzk(-payment.owedCzk)}. ${t("payment.overpaymentRefund")}`
            : null
  return note ? <p className="py-2 text-sm text-muted-foreground">{note}</p> : null
}
