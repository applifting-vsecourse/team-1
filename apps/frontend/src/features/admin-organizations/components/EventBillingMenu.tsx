import { CircleCheck, Ellipsis, ReceiptText } from "lucide-react"
import { useTranslation } from "react-i18next"

import { rowMenuItemClassName } from "@/components/molecules/rowMenuClassNames"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

import type { OrganizationEvent } from "@/features/admin-organizations/api/adminOrganizations"

/** The one step the settlement can take next; nothing else is offered, there is no way back. */
// Figma (Design system v2): Správce · Detail organizace · fakturační údaje a vyúčtování · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28404-81964 (360 px: 28404-82320)
// Figma (Design system v2): Správce · Detail organizace · označit jako uhrazené · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28405-54613 (360 px: 28405-54972)
export function EventBillingMenu({
  event,
  onBill,
  onPay,
}: {
  event: OrganizationEvent
  onBill: () => void
  onPay: () => void
}) {
  const { t } = useTranslation("adminOrganizations")
  const { billing } = event
  const next = billing?.canBill ? "bill" : billing?.status === "BILLED" ? "pay" : null
  if (next === null) return <span className="inline-block size-9" />

  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon-lg"
          aria-label={t("billing.actionsOf", { name: event.name })}
          className="text-muted-foreground"
        >
          <Ellipsis aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem
          className={rowMenuItemClassName}
          onSelect={next === "bill" ? onBill : onPay}
        >
          {next === "bill" ? <ReceiptText aria-hidden /> : <CircleCheck aria-hidden />}
          {t(next === "bill" ? "billing.markBilled" : "billing.markPaid")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
