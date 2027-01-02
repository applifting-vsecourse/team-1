import { Plus, RotateCcw, TriangleAlert } from "lucide-react"
import { useTranslation } from "react-i18next"

import { BrandDivider } from "@/components/atoms/BrandDivider"
import { Alert, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"

import type { PublicEvent } from "@/features/application-form/api/publicEvent"
import { ContactCard } from "@/features/application-form/components/ApplicationForm/ContactCard"
import { ErrorSummary } from "@/features/application-form/components/ApplicationForm/ErrorSummary"
import type { useParticipantList } from "@/features/application-form/components/ApplicationForm/hooks/useParticipantList"
import { RemovedParticipantNotice } from "@/features/application-form/components/ApplicationForm/RemovedParticipantNotice"
import { EventSummary } from "@/features/application-form/components/EventSummary"
import { ParticipantFields } from "@/features/application-form/components/ParticipantFields/ParticipantFields"

/** The first step: the event, the participants and the contact. */
export function DetailsStep({
  event,
  participants,
  errorCount,
  isSubmitting,
  hasEntries,
  onGoToFirstError,
  onClear,
}: {
  event: PublicEvent
  participants: ReturnType<typeof useParticipantList>
  errorCount: number
  isSubmitting: boolean
  hasEntries: boolean
  onGoToFirstError: () => void
  onClear: (button: HTMLButtonElement) => void
}) {
  const { t } = useTranslation(["applicationForm", "errors"])
  const { fields, removed, add, removeAt, undoRemove } = participants
  return (
    <>
      <BrandDivider />
      {event.registrationPaused ? (
        <Alert
          variant="warning"
          className="border-status-warning/30"
        >
          <TriangleAlert aria-hidden />
          <AlertTitle>{t("errors:REGISTRATION_PAUSED")}</AlertTitle>
        </Alert>
      ) : null}
      {event.location ? (
        <p className="text-sm wrap-anywhere text-muted-foreground md:hidden">{event.location}</p>
      ) : null}
      <div className="hidden md:contents">
        <EventSummary event={event} />
      </div>
      {errorCount > 0 ? (
        <ErrorSummary
          count={errorCount}
          onGoToFirst={onGoToFirstError}
        />
      ) : null}
      {fields.map((field, index) => (
        <ParticipantFields
          key={field.id}
          index={index}
          terms={event.terms}
          isDisabled={isSubmitting}
          onRemove={fields.length > 1 ? () => removeAt(index) : undefined}
        />
      ))}

      <Button
        type="button"
        variant="ghost"
        size="lg"
        className="w-full sm:w-auto sm:self-start"
        disabled={isSubmitting}
        onClick={add}
      >
        <Plus aria-hidden />
        {t("form.addParticipant")}
      </Button>

      {removed && (
        <RemovedParticipantNotice
          removed={removed}
          onUndo={() => undoRemove(removed)}
        />
      )}
      <ContactCard />

      {/* Figma (Design system v2): Přihláška · Začít znovu · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28352-28461 / https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28352-28679 */}
      {hasEntries ? (
        <Button
          type="button"
          variant="outline"
          size="lg"
          className="w-full sm:w-auto sm:self-start"
          disabled={isSubmitting}
          onClick={(event) => onClear(event.currentTarget)}
        >
          <RotateCcw aria-hidden />
          {t("form.clear")}
        </Button>
      ) : null}
    </>
  )
}
