import { useQuery } from "@tanstack/react-query"
import { useNavigate } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { ErrorState } from "@/components/molecules/ErrorState"
import { LoadingState } from "@/components/molecules/LoadingState"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"

import { eventsQueryOptions } from "@/features/events/api/events"
import { myOrganizationsQueryOptions } from "@/features/events/api/organizations"
import { NewEventForm } from "@/features/events/components/NewEventForm/NewEventForm"
import { useCreateEvent } from "@/features/events/hooks/useCreateEvent"

/**
 * Name, organization, venue and description of a new event in a dialog, with
 * Cancel / Create at the bottom (stacked on a phone, the primary on top). No intro text (Figma F5).
 * Terms, prices and rooms come later.
 */
// Figma (Design system v2): F5 / Dialog Vytvořit akci · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=15398-322 (mobile 15398-382; error 15398-425 / 15398-489)
export function NewEventPage() {
  const { t } = useTranslation("events")
  const navigate = useNavigate()
  const create = useCreateEvent()
  const organizations = useQuery(myOrganizationsQueryOptions())
  // Which organization has no event yet, so this one would be its free one (D-322).
  const events = useQuery({ ...eventsQueryOptions(), refetchOnMount: "always" })
  const freshEvents = events.isFetchedAfterMount ? events.data : undefined
  const error = organizations.error ?? events.error

  return (
    <Dialog
      open
      onOpenChange={(isOpen) => {
        if (!isOpen && !create.isPending) {
          void navigate({ to: ROUTES.organizer.events, replace: true })
        }
      }}
    >
      <DialogContent
        showCloseButton={!create.isPending}
        aria-describedby={undefined}
        className="max-h-[90dvh] overflow-y-auto sm:max-w-160"
      >
        <DialogHeader>
          <DialogTitle>{t("new.title")}</DialogTitle>
        </DialogHeader>
        {!error && !(organizations.data && freshEvents) ? <LoadingState /> : null}
        {error ? (
          <ErrorState
            title={t("list.errorTitle")}
            error={error}
            onRetry={() => {
              void organizations.refetch()
              void events.refetch()
            }}
          />
        ) : null}
        {organizations.data && freshEvents ? (
          <NewEventForm
            organizations={organizations.data}
            events={freshEvents}
            create={create}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  )
}
