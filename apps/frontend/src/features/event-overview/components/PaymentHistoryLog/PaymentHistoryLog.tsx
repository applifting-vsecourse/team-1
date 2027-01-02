import { useRef, useState, type ReactNode } from "react"
import { useTranslation } from "react-i18next"

import { SectionHeader } from "@/components/molecules/SectionHeader"
import { Card } from "@/components/ui/card"
import { usePagination } from "@/hooks/usePagination"

import type { Payment, PaymentApplication } from "@/features/event-overview/api/payments"
import { PaymentCancellation } from "@/features/event-overview/components/PaymentCancellation"
import { PaymentCorrection } from "@/features/event-overview/components/PaymentCorrection/PaymentCorrection"
import { paymentLines } from "@/features/event-overview/components/PaymentHistoryLog/lib/payment-lines"
import { PaymentHistoryRows } from "@/features/event-overview/components/PaymentHistoryLog/PaymentHistoryRows"
import type { PaymentLineAction } from "@/features/event-overview/components/PaymentHistoryLog/PaymentLineActions"
import { RecordPages } from "@/features/event-overview/components/RecordPages"
import { useReturnFocus } from "@/features/event-overview/hooks/useReturnFocus"

/** Every recorded payment and refund of the application, oldest first, with the correction and the cancellation of each. */
// Figma (Design system v2): Historie plateb · seznam · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28474-81390 (360 px: node-id=28474-82464; menu: node-id=28474-81766, 360 px: node-id=28474-82741; empty: node-id=28474-82142, 360 px: node-id=28474-83018)
export function PaymentHistoryLog({
  application,
  subtitle,
}: {
  application: PaymentApplication
  subtitle: ReactNode
}) {
  const { t } = useTranslation("eventOverview")
  const [dialog, setDialog] = useState<{ action: PaymentLineAction; payment: Payment } | null>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const focus = useReturnFocus(heading)
  const { pageItems, page, pageSize, total, setPage } = usePagination(paymentLines(application))
  const close = () => {
    setDialog(null)
    focus.restore()
  }

  return (
    <>
      <SectionHeader
        title={t("payment.history")}
        titleRef={heading}
        description={subtitle}
      />
      {total === 0 ? (
        <Card className="p-4">
          <p className="text-sm text-muted-foreground">{t("payment.empty")}</p>
        </Card>
      ) : (
        <RecordPages
          page={page}
          pageSize={pageSize}
          total={total}
          onPageChange={setPage}
        >
          <PaymentHistoryRows
            lines={pageItems}
            onAction={(action, payment, trigger) => {
              focus.remember(trigger)
              setDialog({ action, payment })
            }}
          />
        </RecordPages>
      )}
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
