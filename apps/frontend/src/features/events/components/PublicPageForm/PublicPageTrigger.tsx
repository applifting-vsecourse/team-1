import { Globe } from "lucide-react"
import { useTranslation } from "react-i18next"

import { SettingsCardHeader } from "@/components/molecules/SettingsCard"
import { AccordionTrigger } from "@/components/ui/accordion"
import { Badge } from "@/components/ui/badge"

import type { OrganizerEvent } from "@/features/events/api/events"
import { catalogReason } from "@/features/events/components/PublicPageForm/lib/public-page"

/** The closed section: what it holds, and whether the event is in the catalog or why it is not. */
export function PublicPageTrigger({ event }: { event: OrganizerEvent }) {
  const { t } = useTranslation("events")
  // The catalog lists a published event only while its registration works.
  const isListed = event.publishedInCatalog && event.applicationsOpen
  return (
    <AccordionTrigger
      aria-label={t("publicPage.title")}
      aria-describedby={
        isListed ? "public-page-summary" : "public-page-summary public-page-catalog-reason"
      }
      className="gap-3 hover:no-underline sm:py-6 [&>svg]:size-5"
    >
      <SettingsCardHeader
        as="span"
        icon={Globe}
        title={t("publicPage.title")}
        description={t("publicPage.sectionDescription")}
        descriptionId="public-page-summary"
        aside={
          <Badge
            variant={isListed ? "success" : "default"}
            className={isListed ? undefined : "bg-wash"}
          >
            {t(isListed ? "publicPage.listed" : "publicPage.notListed")}
          </Badge>
        }
      >
        {!isListed ? (
          <span
            id="public-page-catalog-reason"
            className="text-sm font-medium text-foreground"
          >
            {t(catalogReason(event))}
          </span>
        ) : null}
      </SettingsCardHeader>
    </AccordionTrigger>
  )
}
