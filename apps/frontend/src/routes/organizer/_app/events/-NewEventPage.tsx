import { useQuery } from "@tanstack/react-query"
import { useNavigate } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { ErrorState } from "@/components/molecules/ErrorState"
import { LoadingState } from "@/components/molecules/LoadingState"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { useRepeatedPressGuard } from "@/hooks/useRepeatedPressGuard"

import { eventsQueryOptions } from "@/features/events/api/events"
import { myOrganizationsQueryOptions } from "@/features/events/api/organizations"
import { NewEventForm } from "@/features/events/components/NewEventForm/NewEventForm"
import { useCreateEvent } from "@/features/events/hooks/useCreateEvent"

/**
 * A new event in a dialog of two steps: name, organization, venue and description, then the paid
 * modules. Terms, prices and rooms come later.
 */
// Figma (Design system v2): Vytvořit akci · krok 1 ze 2 · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28474-73198 (360 px: https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28474-73403)
// Vytvořit akci · krok 2 ze 2 · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28474-73972 (360 px: https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28474-74209)
export function NewEventPage() {
  const { t } = useTranslation("events")
  const navigate = useNavigate()
  const create = useCreateEvent()
  const pressGuard = useRepeatedPressGuard()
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
        onPointerDownOutside={pressGuard.onPointerDownOutside}
        onClickCapture={pressGuard.onClickCapture}
        className="gap-4 max-sm:p-5 sm:max-w-160 max-sm:[&_[data-slot=dialog-close]]:right-5"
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
            onStepPress={pressGuard.remember}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  )
}
