import { TriangleAlert } from "lucide-react"
import { useTranslation } from "react-i18next"

import { BackLink } from "@/components/atoms/BackLink"
import { HeadingBand } from "@/components/atoms/HeadingBand"
import { Alert, AlertTitle } from "@/components/ui/alert"

import type { EditableApplication } from "@/features/participant/api/applicationEdit"
import { AccommodationCard } from "@/features/participant/components/EditApplicationForm/AccommodationCard"
import { ContactCard } from "@/features/participant/components/EditApplicationForm/ContactCard"
import { DiscardChangesDialog } from "@/features/participant/components/EditApplicationForm/DiscardChangesDialog"
import { FormActions } from "@/features/participant/components/EditApplicationForm/FormActions"
import { useEditApplicationForm } from "@/features/participant/components/EditApplicationForm/hooks/useEditApplicationForm"
import { PersonalCard } from "@/features/participant/components/EditApplicationForm/PersonalCard"

// Figma (Design system v2): US-34 / Upravit údaje · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=20491-16159 (360 px: 20491-16398); Chyba uložení 20491-17377 (360 px: 20491-17622)
// Figma (Design system v2): #38 individuální řešení ubytování · nezaškrtnuto node-id=25586-32206 (360 px: 25586-32330); zaškrtnuto s poznámkou 25586-32411 (360 px: 25586-32543); chyba 25586-32632 (360 px: 25586-32768)
// Figma (Design system v2): #516 Úprava zájmen přihlašovatelem · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27282-154622 (360 px: node-id=27282-154730)
// Figma (Design system v2): Upravit přihlášku · Zrušit vedle Uložit · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28352-67768 / https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28352-68115
export function EditApplicationForm({
  applicationId,
  initial,
}: {
  applicationId: string
  initial: EditableApplication
}) {
  const { t } = useTranslation("participant")
  const {
    detail,
    form,
    save,
    mutation,
    blocker,
    isChanged,
    hasAccommodation,
    noteLength,
    visibleFields,
  } = useEditApplicationForm(applicationId, initial)
  const { errors } = form.formState
  const isShown = {
    firstName: !mutation.isError || visibleFields.firstName,
    lastName: !mutation.isError || visibleFields.lastName,
    birthDate: !mutation.isError || visibleFields.birthDate,
    pronouns: !mutation.isError || visibleFields.pronouns,
    phone: !mutation.isError || visibleFields.phone,
    accommodation: !mutation.isError || visibleFields.accommodationRequest,
  }
  const shouldShowPersonalCard =
    isShown.firstName || isShown.lastName || isShown.birthDate || isShown.pronouns
  // Registered here, in this order: after a refused save the focus goes to the first invalid field
  // in the order of registration. The phone is registered even while its card is hidden.
  const phone = form.register("phone")
  const registrations = {
    firstName: isShown.firstName ? form.register("firstName") : undefined,
    lastName: isShown.lastName ? form.register("lastName") : undefined,
    pronouns: isShown.pronouns ? form.register("pronouns") : undefined,
  }
  const note =
    isShown.accommodation && hasAccommodation
      ? form.register("accommodationRequest", {
          // The limit shows while typing, not only after a save.
          onChange: () => void form.trigger("accommodationRequest"),
        })
      : undefined

  return (
    <form
      className="flex w-full flex-col gap-6"
      onSubmit={(event) => void save(event)}
    >
      {/* Figma v2: edit application · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=20491-16159 (mobile 20491-16398). */}
      {/* Figma v2: Discard edits · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK?node-id=22540-121751 (mobile 22540-121810). */}
      {blocker.status === "blocked" && (
        <DiscardChangesDialog
          onKeep={blocker.reset}
          onDiscard={blocker.proceed}
        />
      )}
      <BackLink {...detail}>{t("edit.backToApplication")}</BackLink>
      <HeadingBand motif="forms">
        <h1 className="text-2xl font-bold">
          {t(mutation.isError ? "edit.saveErrorTitle" : "edit.title")}
        </h1>
        {!mutation.isError && (
          <p className="mt-2 text-muted-foreground">
            {initial.firstName} {initial.lastName} · {initial.eventName}
          </p>
        )}
      </HeadingBand>
      <div className="mx-auto flex w-full max-w-180 flex-col gap-6">
        {mutation.isError ? (
          <Alert variant="destructive">
            <TriangleAlert aria-hidden="true" />
            <AlertTitle>{t("edit.saveError")}</AlertTitle>
          </Alert>
        ) : null}
        {shouldShowPersonalCard ? (
          <PersonalCard
            isShown={isShown}
            registrations={registrations}
            control={form.control}
            birthDateError={errors.birthDate?.message}
          />
        ) : null}
        {isShown.phone ? (
          <ContactCard
            registration={phone}
            error={errors.phone?.message}
          />
        ) : null}
        {isShown.accommodation ? (
          <AccommodationCard
            control={form.control}
            hasAccommodation={hasAccommodation}
            noteRegistration={note}
            noteError={errors.accommodationRequest?.message}
            noteLength={noteLength}
          />
        ) : null}
        <FormActions
          cancel={detail}
          isPending={mutation.isPending}
          isFailed={mutation.isError}
          isChanged={isChanged}
        />
      </div>
    </form>
  )
}
