import { useQuery } from "@tanstack/react-query"
import { Link } from "@tanstack/react-router"
import { ChevronDown } from "lucide-react"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { ErrorState } from "@/components/molecules/ErrorState"
import { LoadingState } from "@/components/molecules/LoadingState"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"

import { individualRequestsQueryOptions } from "@/features/events/api/individual-requests"
import { participantName } from "@/features/events/components/room-assignment-labels"

// The third view of the accommodation: who asked to settle the accommodation individually in the term and what they wrote.
// Figma (Design system v2): #514 / Požadavky ve vybraném termínu · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27282-163381 (mobile 27282-163930)
// Figma (Design system v2): #514 / Vybraný termín bez požadavků · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27282-164406 (mobile 27282-164938)
export function IndividualRequestsCard({ eventId, termId }: { eventId: string; termId: string }) {
  const { t } = useTranslation("events")
  const query = useQuery(individualRequestsQueryOptions(eventId, termId))
  // A failed refetch keeps the last data in the cache, but a list that may be stale must not look current.
  if (query.isError || !query.data) {
    return query.isError ? (
      <ErrorState
        title={t("individualRequests.loadFailed")}
        error={query.error}
        onRetry={() => {
          void query.refetch()
        }}
      />
    ) : (
      <LoadingState />
    )
  }
  const { requests } = query.data
  return (
    <Card className="min-w-0 gap-4 px-4 py-4 sm:px-6">
      <h3 className="text-xl font-semibold">{t("individualRequests.title")}</h3>
      {requests.length === 0 ? (
        <p>{t("individualRequests.none")}</p>
      ) : (
        <ul className="divide-y border-t">
          {requests.map((item) => {
            const name = participantName(item)
            return (
              <Collapsible
                asChild
                key={item.applicationTermId}
              >
                <li className="grid grid-cols-[minmax(0,1fr)] items-start gap-3 py-4 last:pb-0 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:gap-6">
                  <div className="min-w-0 wrap-anywhere">
                    {item.request ? (
                      <>
                        <CollapsibleTrigger asChild>
                          <Button
                            variant="ghost"
                            className="group -ml-2 h-auto min-h-control max-w-full justify-start px-2 text-left text-base font-semibold whitespace-normal"
                          >
                            <span className="min-w-0 wrap-anywhere">{name}</span>
                            <ChevronDown
                              aria-hidden
                              className="group-data-[state=open]:rotate-180"
                            />
                          </Button>
                        </CollapsibleTrigger>
                        <CollapsibleContent
                          forceMount
                          className="text-sm whitespace-pre-wrap text-muted-foreground data-[state=closed]:line-clamp-2"
                        >
                          {item.request}
                        </CollapsibleContent>
                      </>
                    ) : (
                      <p className="font-semibold">{name}</p>
                    )}
                  </div>
                  <Button
                    asChild
                    variant="outline"
                    className="justify-self-start"
                  >
                    <Link
                      to={ROUTES.organizer.application}
                      params={{ eventId, applicationId: item.applicationId }}
                      aria-label={t("individualRequests.openApplication", { name })}
                    >
                      {t("individualRequests.openApplicationShort")}
                    </Link>
                  </Button>
                </li>
              </Collapsible>
            )
          })}
        </ul>
      )}
    </Card>
  )
}
