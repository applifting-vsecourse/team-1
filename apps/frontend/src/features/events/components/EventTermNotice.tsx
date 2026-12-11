import { Link } from "@tanstack/react-router"
import { Info } from "lucide-react"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { termLine } from "@/lib/term-label"

import type { TermNotice } from "@/features/events/hooks/useTermActionResults"

/** What the cancellation did, and the way to the payments the organizer refunds by hand. */
// Figma (Design system v2): US-131 Termín byl zrušen · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=22437-88251 (mobile 22437-88328)
export function EventTermNotice({
  eventId,
  notice,
  isPaymentsAvailable,
}: {
  eventId: string
  notice: TermNotice | null
  isPaymentsAvailable: boolean
}) {
  const { t } = useTranslation("events")
  if (!notice) return null
  if (notice.kind === "price") {
    return (
      <Alert>
        <Info aria-hidden />
        <AlertTitle>{t("terms.batch.priceChanged", { count: notice.count })}</AlertTitle>
      </Alert>
    )
  }
  return (
    <Alert>
      <Info aria-hidden />
      <AlertTitle>{t("terms.cancelledResult.title")}</AlertTitle>
      <AlertDescription>
        <p className="font-medium text-foreground">{termLine(notice.term)}</p>
        <p>{t("terms.cancelledResult.applications", { count: notice.cancelledApplications })}</p>
        {notice.cancelledApplications > 0 ? <p>{t("terms.cancelledResult.emails")}</p> : null}
        <p>{t("terms.cancelledResult.unchanged")}</p>
        {isPaymentsAvailable ? (
          <>
            <p>{t("terms.cancelledResult.refunds")}</p>
            <Button
              asChild
              variant="outline"
              size="lg"
              className="mt-2"
            >
              <Link
                to={ROUTES.organizer.eventPayments}
                params={{ eventId }}
              >
                {t("terms.cancelledResult.payments")}
              </Link>
            </Button>
          </>
        ) : null}
      </AlertDescription>
    </Alert>
  )
}
