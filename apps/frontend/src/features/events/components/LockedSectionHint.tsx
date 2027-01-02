import type { Ref } from "react"
import { Link } from "@tanstack/react-router"
import { ArrowRight } from "lucide-react"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"

export function LockedSectionHint({
  titleId,
  eventId,
  overviewLink,
  onNavigate,
}: {
  titleId: string
  eventId: string
  overviewLink: Ref<HTMLAnchorElement>
  onNavigate: () => void
}) {
  const { t } = useTranslation("events")
  return (
    <>
      <p
        id={titleId}
        className="font-semibold"
      >
        {t("overview.setup.lockedSectionTitle")}
      </p>
      <p>{t("overview.setup.lockedSectionDescription")}</p>
      <Link
        ref={overviewLink}
        to={ROUTES.organizer.event}
        params={{ eventId }}
        className="flex min-h-control w-fit items-center gap-2 rounded-sm font-medium text-link underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        onClick={onNavigate}
      >
        {t("overview.setup.lockedSectionLink")}
        <ArrowRight
          aria-hidden
          className="size-4"
        />
      </Link>
    </>
  )
}
