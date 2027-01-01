import { Link } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { Button } from "@/components/ui/button"

export function ManageRoomsButton({
  eventId,
  termId,
  className,
}: {
  eventId: string
  termId?: string
  className?: string
}) {
  const { t } = useTranslation("eventOverview")

  return (
    <Button
      asChild
      variant="outline"
      size="lg"
      className={className}
    >
      <Link
        to={ROUTES.organizer.eventRooms}
        params={{ eventId }}
        search={{ termId }}
      >
        {t("capacity.manageRooms")}
      </Link>
    </Button>
  )
}
