import { Link } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { Button } from "@/components/ui/button"

import { ManualApplicantCard } from "@/features/event-overview/components/ManualApplicationForm/ManualApplicantCard"
import { ManualParticipantCard } from "@/features/event-overview/components/ManualApplicationForm/ManualParticipantCard"
import { ManualStepActions } from "@/features/event-overview/components/ManualApplicationForm/ManualStepActions"
import type { ManualApplicationFormApi } from "@/features/event-overview/lib/manual-application"

// Figma (Design system v2): #1562 / Krok 1 ze 2 Účastník a kontakt / Desktop · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28474-71055 · Mobil node-id=28474-71307
// Chyby · Desktop node-id=28474-71474 · Mobil node-id=28474-71715
/** Step 1: who is coming and how to reach the applicant. */
export function ManualParticipantStep({
  form,
  eventId,
}: {
  form: ManualApplicationFormApi
  eventId: string
}) {
  const { t } = useTranslation(["eventOverview", "common"])
  const { errors } = form.formState
  // Registered here, before the controlled fields inside the cards: the order of registration
  // decides which of the invalid fields gets the focus.
  const inputs = {
    firstName: form.register("firstName"),
    lastName: form.register("lastName"),
    pronouns: form.register("pronouns"),
    phone: form.register("phone"),
  }
  const emailInput = form.register("email")
  return (
    <>
      <ManualParticipantCard
        form={form}
        errors={errors}
        inputs={inputs}
      />
      <ManualApplicantCard
        form={form}
        errors={errors}
        emailInput={emailInput}
      />
      <ManualStepActions>
        <Button
          asChild
          variant="outline"
          size="lg"
        >
          <Link
            to={ROUTES.organizer.eventApplications}
            params={{ eventId }}
          >
            {t("manual.cancel")}
          </Link>
        </Button>
        <Button
          type="submit"
          size="lg"
        >
          {t("dialogStep.next", { ns: "common" })}
        </Button>
      </ManualStepActions>
    </>
  )
}
