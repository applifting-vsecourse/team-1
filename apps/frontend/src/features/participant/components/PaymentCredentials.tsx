import { useCallback, useRef, useState } from "react"
import { QrCode } from "lucide-react"
import { useTranslation } from "react-i18next"

import { CopyButton } from "@/components/atoms/CopyButton"
import { DetailLine } from "@/components/molecules/DetailLine"
import { PaymentQrDownload } from "@/components/molecules/PaymentQrDownload"
import { Button } from "@/components/ui/button"
import { paymentSpayd } from "@/lib/payment-qr"

export type PaymentQrState = { open: boolean; setOpen: (open: boolean) => void }

type PaymentCredentialsProps = {
  bankAccount: string
  variableSymbol: string
  /** What the QR pays; `0` or less draws no QR (nothing is owed, D-132). */
  qrAmountCzk: number
  eventName: string
  /** The term rows list the symbol before the account (Figma), the whole application the other way. */
  isSymbolFirst?: boolean
  qrState?: PaymentQrState
}

/** The account and the variable symbol with copy buttons, and the QR of the debt when there is one. */
// Figma (Design system v2): #633 Moje přihláška · rozbalené řádky · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28130-15493 (360 px: 28130-16023)
// Figma (Design system v2): Moje přihláška · Platby, Zobrazit QR kód · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28352-64561 / https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28352-64953
export function PaymentCredentials({
  bankAccount,
  variableSymbol,
  qrAmountCzk,
  eventName,
  isSymbolFirst = false,
  qrState,
}: PaymentCredentialsProps) {
  const { t } = useTranslation(["participant", "common"])
  const [isLocalQrOpen, setIsLocalQrOpen] = useState(false)
  const isQrOpen = qrState?.open ?? isLocalQrOpen
  const setIsQrOpen = qrState?.setOpen ?? setIsLocalQrOpen
  const shouldRestoreFocus = useRef(false)
  const restoreFocus = useCallback((button: HTMLButtonElement | null) => {
    if (!button || !shouldRestoreFocus.current) return
    shouldRestoreFocus.current = false
    button.focus()
  }, [])
  const spayd = paymentSpayd({
    bankAccount,
    amountCzk: qrAmountCzk,
    variableSymbol,
    message: eventName,
  })

  const account = {
    label: t("payment.account"),
    value: bankAccount,
    copy: t("common:clipboard.copyAccount"),
  }
  const symbol = {
    label: t("payment.variableSymbol"),
    value: variableSymbol,
    copy: t("common:clipboard.copyVariableSymbol"),
  }
  const lines = isSymbolFirst ? [symbol, account] : [account, symbol]

  return (
    <div className="flex flex-col">
      <dl>
        {lines.map(({ label, value, copy }) => (
          <DetailLine
            key={label}
            label={label}
          >
            <span className="flex items-center justify-between gap-2">
              <span className="break-all">{value}</span>
              <CopyButton
                value={value}
                label={copy}
              />
            </span>
          </DetailLine>
        ))}
      </dl>
      {spayd ? (
        <div className="flex flex-col border-t border-border pt-4">
          {isQrOpen ? (
            <PaymentQrDownload
              spayd={spayd}
              variableSymbol={variableSymbol}
              shouldFocusDownload
              action={
                <Button
                  type="button"
                  variant="ghost"
                  size="lg"
                  aria-expanded
                  onClick={() => {
                    shouldRestoreFocus.current = true
                    setIsQrOpen(false)
                  }}
                >
                  {t("detail.tasks.hideQr")}
                </Button>
              }
            />
          ) : (
            <Button
              type="button"
              ref={restoreFocus}
              variant="outline"
              size="lg"
              className="self-center"
              aria-expanded={false}
              onClick={() => setIsQrOpen(true)}
            >
              <QrCode aria-hidden />
              {t("detail.tasks.showQr")}
            </Button>
          )}
        </div>
      ) : null}
    </div>
  )
}
