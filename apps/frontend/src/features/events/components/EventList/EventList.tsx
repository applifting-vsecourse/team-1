import { useQuery } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import Empty from "@/assets/illustrations/empty.svg?react"
import { BrandDivider } from "@/components/atoms/BrandDivider"
import { EmptyState } from "@/components/molecules/EmptyState"
import { ErrorState } from "@/components/molecules/ErrorState"
import { LoadingState } from "@/components/molecules/LoadingState"

import { eventsQueryOptions } from "@/features/events/api/events"

import { CreateEventButton } from "./CreateEventButton"
import { FilteredEvents } from "./FilteredEvents"

/**
 * The organizer's events: the H1 with the one primary „Vytvořit akci“ and the BrandDivider, a
 * toolbar to search and filter them, and one ink-edged list with a grey column header. The event
 * that was just created is highlighted (the toast comes from the form). Without any event the page
 * is the first run: the illustration, one sentence and the one CTA, no button in the header.
 */
// Figma (Design system v2): F5 / Akce · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=15376-2 (mobile 15376-98)
// Figma (Design system v2): F5 / Akce · filtr organizace · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=15376-300 (mobile 15376-361)
// Figma (Design system v2): #916 / Seznam akcí · přihlašování uzavřeno · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28047-16261 (mobile 28047-16781); filtr Neaktivní 28128-33996 (mobile 28128-34462)
// Figma (Design system v2): #1144 / Seznam akcí · štítek Zdarma · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28351-273490 (mobile 28351-273598)
// Figma (Design system v2): F5 / Akce · první spuštění · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27777-148660 (mobile 27777-148725)
export function EventList({ createdEventId }: { createdEventId?: string }) {
  const { t } = useTranslation("events")
  const { data, isPending, error, refetch } = useQuery(eventsQueryOptions())
  const isFirstRun = data?.length === 0

  return (
    <div className="flex flex-col gap-4 md:gap-6">
      <header className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-4">
          <h1 className="min-w-0 text-3xl/10 font-bold break-words">{t("list.title")}</h1>
          {isFirstRun ? null : <CreateEventButton />}
        </div>
        <BrandDivider />
      </header>
      {isPending ? <LoadingState /> : null}
      {error ? (
        <ErrorState
          title={t("list.errorTitle")}
          error={error}
          onRetry={() => void refetch()}
        />
      ) : null}
      {isFirstRun ? (
        <EmptyState
          title={t("list.empty")}
          illustration={<Empty className="h-45 w-60" />}
          action={<CreateEventButton className="w-70 md:w-90" />}
          className="py-12 md:pt-22"
        />
      ) : null}
      {data && data.length > 0 ? (
        <FilteredEvents
          events={data}
          createdEventId={createdEventId}
        />
      ) : null}
    </div>
  )
}
