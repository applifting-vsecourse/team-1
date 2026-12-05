import { useState } from "react"
import { useTranslation } from "react-i18next"

import { CopyButton } from "@/components/atoms/CopyButton"
import { DetailLine } from "@/components/molecules/DetailLine"
import { PaymentQrDownload } from "@/components/molecules/PaymentQrDownload"
import { Button } from "@/components/ui/button"
import { paymentSpayd } from "@/lib/payment-qr"

type PaymentCredentialsProps = {
  bankAccount: string
  variableSymbol: string
  /** What the QR pays; `0` or less draws no QR (nothing is owed, D-132). */
  qrAmountCzk: number
  eventName: string
  /** The term rows list the symbol before the account (Figma), the whole application the other way. */
  isSymbolFirst?: boolean
}

/** The account and the variable symbol with copy buttons, and the QR of the debt when there is one. */
// Figma (Design system v2): #633 Moje přihláška · rozbalené řádky · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28130-15493 (360 px: 28130-16023)
export function PaymentCredentials({
  bankAccount,
  variableSymbol,
  qrAmountCzk,
  eventName,
  isSymbolFirst = false,
}: PaymentCredentialsProps) {
  const { t } = useTranslation(["participant", "common"])
  const [isQrOpen, setIsQrOpen] = useState(false)
  const spayd = paymentSpayd({
    bankAccount,
    amountCzk: qrAmountCzk,
    variableSymbol,
    message: eventName,
  })

  return (
    <div className="flex flex-col">
      <dl>
        {[
          {
            label: t("payment.account"),
            value: bankAccount,
            copy: t("common:clipboard.copyAccount"),
          },
          {
            label: t("payment.variableSymbol"),
            value: variableSymbol,
            copy: t("common:clipboard.copyVariableSymbol"),
          },
        ]
          .toSorted(() => (isSymbolFirst ? 1 : 0))
          .map(({ label, value, copy }) => (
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
        <>
          <Button
            type="button"
            variant="outline"
            size="lg"
            className="self-start"
            aria-expanded={isQrOpen}
            onClick={() => setIsQrOpen((isOpen) => !isOpen)}
          >
            {t(isQrOpen ? "detail.tasks.hideQr" : "detail.tasks.showQr")}
          </Button>
          {isQrOpen ? (
            <PaymentQrDownload
              spayd={spayd}
              variableSymbol={variableSymbol}
            />
          ) : null}
        </>
      ) : null}
    </div>
  )
}
