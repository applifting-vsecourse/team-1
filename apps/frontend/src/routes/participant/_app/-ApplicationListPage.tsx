import { useState, type ReactNode } from "react"
import { useQuery } from "@tanstack/react-query"
import { Link } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import Empty from "@/assets/illustrations/empty.svg?react"
import Loading from "@/assets/illustrations/loading.svg?react"
import { BrandPageHeader } from "@/components/molecules/BrandPageHeader"
import { EmptyState } from "@/components/molecules/EmptyState"
import { Button } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { todayIsoInAppZone } from "@/lib/date-input"

import { myApplicationsQueryOptions } from "@/features/participant/api/applications"
import { ApplicationGroups } from "@/features/participant/components/ApplicationGroups/ApplicationGroups"
import { isPast } from "@/features/participant/components/ApplicationGroups/lib/application-groups"
import { ApplicationListSkeleton } from "@/features/participant/components/ApplicationListSkeleton"

type ApplicationListPageProps = {
  /** The badge with new posts of an application; a route composes it, as features do not import each other. */
  renderBoardBadge?: (applicationId: string) => ReactNode
}

type View = "upcoming" | "past"

/**
 * All applications under the signed-in account, upcoming or past, grouped by event: the page head
 * with the view tabs, a collapsible list of payment reminders, then one card per event.
 * Applications cancelled in every term wait behind a button. Loading, empty and error are drawn here (DESIGN.md).
 */
// Figma (Design system v2): US-54 / Moje přihlášky · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=15649-2 (360 px: node-id=15649-122)
// Figma (Design system v2): empty 15649-449, error 27647-35149, loading 27647-34812, past 27647-35438
export function ApplicationListPage({ renderBoardBadge }: ApplicationListPageProps) {
  const { t } = useTranslation("participant")
  const { data, isPending, error, refetch } = useQuery(myApplicationsQueryOptions())
  const [view, setView] = useState<View>("upcoming")
  const title = t("applications.title")

  // A failed refetch keeps the cached data: an empty list from before is an error now, not "no applications".
  if (data?.length === 0 && !error) {
    return (
      <>
        <BrandPageHeader
          title={title}
          isIllustrationBesideTitle
        />
        <EmptyState
          className="mx-auto w-full max-w-102"
          title={t("list.emptyTitle")}
          message={t("list.emptyDescription")}
          illustration={<Empty className="w-60" />}
          action={
            <Button
              asChild
              variant="outline"
              size="lg"
              className="w-full"
            >
              <Link to={ROUTES.catalog}>{t("list.findEvent")}</Link>
            </Button>
          }
        />
      </>
    )
  }

  // Terms are Prague days (D-110), whatever the browser's zone.
  const today = todayIsoInAppZone()
  const content = isPending ? (
    <ApplicationListSkeleton />
  ) : error ? (
    <EmptyState
      role="alert"
      className="mx-auto w-full max-w-102"
      title={t("list.errorTitle")}
      illustration={<Loading className="w-60" />}
      action={
        <Button
          size="lg"
          className="w-full"
          onClick={() => void refetch()}
        >
          {t("list.retry")}
        </Button>
      }
    />
  ) : (
    <ApplicationGroups
      key={view}
      applications={data.filter((application) => isPast(application, today) === (view === "past"))}
      emptyText={t(view === "past" ? "list.pastEmpty" : "list.upcomingEmpty")}
      renderBoardBadge={renderBoardBadge}
    />
  )

  return (
    <Tabs
      value={view}
      onValueChange={(value) => setView(value as View)}
      className="gap-8"
    >
      <BrandPageHeader
        title={title}
        isIllustrationBesideTitle
        actions={
          // The header stretches its controls on a phone; the view tabs keep their width (Figma 15649:122).
          <TabsList className="max-md:w-fit">
            <TabsTrigger value="upcoming">{t("list.upcoming")}</TabsTrigger>
            <TabsTrigger value="past">{t("list.past")}</TabsTrigger>
          </TabsList>
        }
      />
      <TabsContent
        value={view}
        className="flex flex-col gap-8"
      >
        {content}
      </TabsContent>
    </Tabs>
  )
}
