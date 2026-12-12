import { useNavigate } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { ViewToggleGroup, ViewToggleGroupItem } from "@/components/molecules/ViewToggleGroup"

const paths = {
  payments: ROUTES.organizer.eventPayments,
  overpayments: ROUTES.organizer.eventOverpayments,
} as const

// Figma (Design system v2): Platby · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28229-86973 (360 px: 28229-87545)
// Figma (Design system v2): Přeplatky · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28229-87251 (360 px: 28229-87725)
export function PaymentsViewNavigation({
  eventId,
  view,
}: {
  eventId: string
  view: keyof typeof paths
}) {
  const { t } = useTranslation("eventOverview")
  const navigate = useNavigate()

  const controlId = (target: keyof typeof paths) => `payment-view-${eventId}-${target}`
  const selectView = async (target: keyof typeof paths, isKeyboardActivation: boolean) => {
    if (target === view) return
    await navigate({ to: paths[target], params: { eventId } })
    // The sibling route has its own control. Continue keyboard navigation from the new selection.
    if (isKeyboardActivation) {
      document.getElementById(controlId(target))?.focus({ preventScroll: true })
    }
  }

  return (
    <ViewToggleGroup
      isGrid
      className="print:hidden"
      aria-label={t("paymentsOverview.views")}
      value={view}
    >
      <ViewToggleGroupItem
        id={controlId("payments")}
        value="payments"
        onClick={(event) => void selectView("payments", event.detail === 0)}
      >
        {t("paymentsOverview.title")}
      </ViewToggleGroupItem>
      <ViewToggleGroupItem
        id={controlId("overpayments")}
        value="overpayments"
        onClick={(event) => void selectView("overpayments", event.detail === 0)}
      >
        {t("overpayments.tab")}
      </ViewToggleGroupItem>
    </ViewToggleGroup>
  )
}
