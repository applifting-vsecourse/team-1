import { useRef, useState } from "react"
import { useTranslation } from "react-i18next"

import { Card } from "@/components/ui/card"

import type { Payment, PaymentApplication } from "@/features/event-overview/api/payments"
import { PaymentCancellation } from "@/features/event-overview/components/PaymentCancellation"
import { PaymentCorrection } from "@/features/event-overview/components/PaymentCorrection/PaymentCorrection"
import { PaymentHistory } from "@/features/event-overview/components/PaymentDetail/PaymentHistory"
import { useReturnFocus } from "@/features/event-overview/hooks/useReturnFocus"

// Figma (Design system v2): Detail přihlášky · akce v menu ⋯ a tužka · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28384-89464 (360 px: node-id=28384-89759)
export function PaymentHistoryCard({ application }: { application: PaymentApplication }) {
  const { t } = useTranslation("eventOverview")
  const [dialog, setDialog] = useState<{ action: "cancel" | "correct"; payment: Payment } | null>(
    null,
  )
  const heading = useRef<HTMLHeadingElement>(null)
  const focus = useReturnFocus(heading)
  const close = () => {
    setDialog(null)
    focus.restore()
  }

  return (
    <>
      <Card className="gap-3 p-4">
        <h3
          ref={heading}
          tabIndex={-1}
          className="text-xl font-bold tracking-tight md:text-2xl"
        >
          {t("payment.history")}
        </h3>
        {application.payments.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("payment.empty")}</p>
        ) : (
          <PaymentHistory
            label={t("payment.history")}
            payments={application.payments}
            terms={application.terms}
            onCancel={(payment, trigger) => {
              focus.remember(trigger)
              setDialog({ action: "cancel", payment })
            }}
            onCorrect={(payment, trigger) => {
              focus.remember(trigger)
              setDialog({ action: "correct", payment })
            }}
          />
        )}
      </Card>
      {dialog?.action === "cancel" ? (
        <PaymentCancellation
          application={application}
          payment={dialog.payment}
          onClose={close}
        />
      ) : null}
      {dialog?.action === "correct" ? (
        <PaymentCorrection
          application={application}
          payment={dialog.payment}
          onClose={close}
        />
      ) : null}
    </>
  )
}
