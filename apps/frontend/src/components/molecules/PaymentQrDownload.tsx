import { useCallback, useState, type ReactNode } from "react"
import { Download } from "lucide-react"
import QRCode from "qrcode"
import { useTranslation } from "react-i18next"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { usePaymentQr } from "@/hooks/usePaymentQr"

// Figma: #259 · Chyba stažení QR · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK?node-id=22515-10865
// Figma (Design system v2): Po odeslání · QR kód · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28352-37222 / https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28352-37418
export function PaymentQrDownload({
  spayd,
  variableSymbol,
  layout = "payment",
  action,
  shouldFocusDownload = false,
}: {
  spayd: string | null
  variableSymbol: string
  layout?: "payment" | "confirmation"
  action?: ReactNode
  shouldFocusDownload?: boolean
}) {
  const isConfirmation = layout === "confirmation"
  const { t } = useTranslation("common")
  const image = usePaymentQr(spayd)
  const focusDownload = useCallback((button: HTMLButtonElement | null) => {
    button?.focus()
  }, [])
  const [isSaving, setSaving] = useState(false)
  const [hasFailed, setFailed] = useState(false)
  const save = async () => {
    if (!spayd) return
    setSaving(true)
    setFailed(false)
    try {
      const link = document.createElement("a")
      link.href = image ?? (await QRCode.toDataURL(spayd, { width: 200, margin: 2 }))
      link.download = `qr-${variableSymbol}.png`
      link.click()
    } catch {
      setFailed(true)
    } finally {
      setSaving(false)
    }
  }
  return (
    <div className="flex min-w-0 flex-col items-center gap-6 py-3">
      {image && (
        <img
          src={image}
          width={200}
          height={200}
          className={isConfirmation ? "size-32" : "size-36"}
          alt={t("termPayment.summaryQrAlt")}
        />
      )}
      <div className="flex w-full flex-col justify-center gap-3 sm:flex-row sm:flex-wrap">
        <Button
          type="button"
          ref={shouldFocusDownload ? focusDownload : undefined}
          variant="outline"
          size="lg"
          disabled={!spayd || isSaving}
          onClick={() => void save()}
        >
          <Download aria-hidden />
          {t("termPayment.saveQr")}
        </Button>
        {action}
      </div>
      {hasFailed && (
        <Alert variant="destructive">
          <AlertTitle>{t("termPayment.downloadError")}</AlertTitle>
          <AlertDescription>{t("termPayment.retryDownload")}</AlertDescription>
        </Alert>
      )}
    </div>
  )
}
