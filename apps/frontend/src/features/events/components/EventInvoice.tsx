import { useMutation } from "@tanstack/react-query"
import { Download } from "lucide-react"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { PendingButton } from "@/components/atoms/PendingButton"
import { PaymentQrDownload } from "@/components/molecules/PaymentQrDownload"
import { formatDate } from "@/lib/date"
import { formatCzk } from "@/lib/money"
import { notify } from "@/lib/notify"

import { fetchInvoice, type EventBilling } from "@/features/events/api/event-fee"

// Figma (Design system v2): Nastavení akce · Poplatek za akci · vyúčtováno · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28406-52935 (360 px: 28406-53125)
// The frame covers the billed card. The payment and PDF actions have no separate frame yet.
export function EventInvoice({
  eventId,
  organizationId,
  billing,
}: {
  eventId: string
  organizationId: string
  billing: EventBilling
}) {
  const { t } = useTranslation(["events", "organizationSettings"])
  const {
    amounts,
    dueOn,
    invoiceNumber,
    invoiceAvailable: isInvoiceAvailable,
    paymentSpayd,
    missingDetails,
  } = billing
  const invoice = useMutation({
    mutationFn: () => fetchInvoice(eventId),
    onSuccess: (pdf) => {
      const url = URL.createObjectURL(pdf)
      const link = document.createElement("a")
      link.href = url
      link.download = `faktura-${invoiceNumber}.pdf`
      document.body.append(link)
      link.click()
      link.remove()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
    },
    onError: () => notify.error(t("fee.invoice.downloadFailed")),
  })
  if (!amounts || !invoiceNumber || !dueOn) return null

  const download = isInvoiceAvailable ? (
    <PendingButton
      type="button"
      variant="outline"
      size="lg"
      isPending={invoice.isPending}
      onClick={() => invoice.mutate()}
    >
      <Download aria-hidden />
      {t("fee.invoice.download")}
    </PendingButton>
  ) : null

  return (
    <div className="flex flex-col gap-3 border-b border-border pb-4">
      <p className="font-semibold">
        {t("fee.invoice.number")}: {invoiceNumber}
      </p>
      <dl className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-1 text-sm">
        <dt>{t("fee.invoice.vat")}</dt>
        <dd className="text-right">{formatCzk(amounts.vatCzk)}</dd>
        <dt className="font-semibold">{t("fee.invoice.total")}</dt>
        <dd className="text-right font-semibold">{formatCzk(amounts.totalCzk)}</dd>
        <dt>{t("fee.invoice.due")}</dt>
        <dd className="text-right">{formatDate(dueOn)}</dd>
      </dl>
      {paymentSpayd && billing.status === "BILLED" ? (
        <PaymentQrDownload
          spayd={paymentSpayd}
          variableSymbol={invoiceNumber}
          action={download}
        />
      ) : (
        download
      )}
      {!isInvoiceAvailable && missingDetails.length > 0 ? (
        <p className="text-sm">
          {t("fee.invoice.missing", {
            fields: missingDetails
              .map((field) => t(`billing.fields.${field}`, { ns: "organizationSettings" }))
              .join(", "),
          })}{" "}
          <a
            className="text-link underline"
            href={`${ROUTES.organizer.organization}?${new URLSearchParams({ organizationId })}`}
          >
            {t("fee.invoice.settings")}
          </a>
        </p>
      ) : null}
    </div>
  )
}
