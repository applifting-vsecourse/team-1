import { useState } from "react"
import { Pencil } from "lucide-react"
import { useTranslation } from "react-i18next"

import { RowText } from "@/components/molecules/RowText"
import { Button } from "@/components/ui/button"
import { formatDate } from "@/lib/date"
import { cn } from "@/lib/utils"

import type { PaymentApplication } from "@/features/event-overview/api/payments"
import { ParticipantEditDialog } from "@/features/event-overview/components/ParticipantEditDialog/ParticipantEditDialog"

type ParticipantDetailsProps = {
  application: Pick<
    PaymentApplication,
    | "id"
    | "firstName"
    | "lastName"
    | "birthDate"
    | "gender"
    | "pronouns"
    | "email"
    | "phone"
    | "isEditable"
    | "individualAccommodation"
    | "accommodationRequest"
  >
  /** The pencil in the row, used by the application detail only; elsewhere the full button. */
  hasIconEdit?: boolean
}

/**
 * The rows of „Údaje účastníka“: the participant (date of birth, gender, pronouns) with the button
 * that opens the edit dialog while the application can still be edited, the applicant's e-mail
 * and phone, and who asked to settle the accommodation individually. The caller puts them in a list.
 */
// Figma (Design system v2): #1207 Detail přihlášky · tužka · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28384-89464 (360 px: node-id=28384-89759)
// Figma (Design system v2): Detail přihlášky · Údaje účastníka · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28045-13715 (360 px: node-id=28045-14278)
// Figma v2: US-53 Detail účastníka · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=22475-86190 (mobile 22475-86352)
// Figma (Design system v2): #516 Zájmena v údajích účastníka · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27282-154886 (360 px: node-id=27282-155010)
export function ParticipantDetails({ application, hasIconEdit }: ParticipantDetailsProps) {
  const { t } = useTranslation("eventOverview")
  const [isEditing, setIsEditing] = useState(false)
  const person = [
    formatDate(application.birthDate),
    t(application.gender === "FEMALE" ? "participant.female" : "participant.male"),
    ...(application.pronouns ? [application.pronouns] : []),
  ].join(" · ")

  return (
    <>
      <div
        className={cn(
          "flex min-h-14 gap-4 px-4 py-3",
          hasIconEdit ? "items-center" : "flex-col gap-2 sm:flex-row sm:items-center sm:gap-4",
        )}
      >
        <div className="min-w-0 flex-1">
          <RowText
            title={`${application.firstName} ${application.lastName}`}
            description={person}
          />
        </div>
        {!application.isEditable ? null : hasIconEdit ? (
          <Button
            variant="ghost"
            size="icon-sm"
            // A long name would run the tooltip off a phone screen.
            tooltipClassName="max-w-[calc(100vw-2rem)] wrap-anywhere"
            aria-label={t("detail.participant.editNamed", {
              name: `${application.firstName} ${application.lastName}`,
            })}
            onClick={() => setIsEditing(true)}
          >
            <Pencil aria-hidden />
          </Button>
        ) : (
          <Button
            variant="outline"
            size="lg"
            className="w-full sm:w-auto"
            onClick={() => setIsEditing(true)}
          >
            {t("detail.participant.edit")}
          </Button>
        )}
      </div>
      <div className="flex min-h-14 flex-col gap-0.5 px-4 py-3 text-sm">
        <span className="font-semibold">{t("payment.applicant")}</span>
        <span className="flex flex-wrap gap-x-2 wrap-anywhere text-muted-foreground">
          <a
            className="text-link underline"
            href={`mailto:${application.email}`}
          >
            {application.email}
          </a>
          {application.phone ? (
            <>
              <span aria-hidden>·</span>
              <a
                className="text-link underline"
                href={`tel:${application.phone}`}
              >
                {application.phone}
              </a>
            </>
          ) : (
            <>
              <span aria-hidden>·</span>
              <span>{t("payment.phoneNone")}</span>
            </>
          )}
        </span>
      </div>
      {/* Only for organizers; hidden when nobody asked. */}
      {application.individualAccommodation ? (
        <div className="flex min-h-14 flex-col gap-0.5 px-4 py-3 text-sm">
          <span className="font-semibold">{t("payment.individualAccommodation")}</span>
          <span className="wrap-anywhere whitespace-pre-wrap text-muted-foreground">
            <span className="font-medium">{t("payment.individualAccommodationNote")}</span>
            {" · "}
            {application.accommodationRequest ?? t("payment.individualAccommodationNoNote")}
          </span>
        </div>
      ) : null}
      {isEditing ? (
        <ParticipantEditDialog
          application={application}
          onClose={() => setIsEditing(false)}
        />
      ) : null}
    </>
  )
}
