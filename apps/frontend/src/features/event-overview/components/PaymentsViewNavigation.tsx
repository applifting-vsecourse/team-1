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

  return (
    <ViewToggleGroup
      isGrid
      className="print:hidden"
      aria-label={t("paymentsOverview.views")}
      value={view}
      onValueChange={(next) => {
        if ((next === "payments" || next === "overpayments") && next !== view) {
          void navigate({ to: paths[next], params: { eventId } })
        }
      }}
    >
      <ViewToggleGroupItem value="payments">{t("paymentsOverview.title")}</ViewToggleGroupItem>
      <ViewToggleGroupItem value="overpayments">{t("overpayments.tab")}</ViewToggleGroupItem>
    </ViewToggleGroup>
  )
}
