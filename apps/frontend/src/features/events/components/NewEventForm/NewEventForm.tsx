import type { MouseEvent } from "react"
import { CircleAlert } from "lucide-react"
import { useTranslation } from "react-i18next"

import { DialogStep } from "@/components/molecules/DialogStep"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Form } from "@/components/ui/form"

import type { OrganizerEvent } from "@/features/events/api/events"
import type { OrganizationSummary } from "@/features/events/api/organizations"
import { useNewEventForm } from "@/features/events/components/NewEventForm/hooks/useNewEventForm"
import type { useCreateEvent } from "@/features/events/hooks/useCreateEvent"

import { NewEventBasics } from "./NewEventBasics"
import { NewEventDetails } from "./NewEventDetails"
import { NewEventFormFooter } from "./NewEventFormFooter"
import { NewEventModules } from "./NewEventModules"

// Figma (Design system v2): #1561 / Vytvořit akci · krok 1 ze 2 Základní údaje · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28474-73198 (360 px: 28474-73403; chybí název: 28474-73581 / 28474-73790)
/** Describe the event first, decide on the paid modules second; only the second step creates it. */
export function NewEventForm({
  organizations,
  events,
  create,
  onStepPress,
}: {
  organizations: OrganizationSummary[]
  events: OrganizerEvent[]
  create: ReturnType<typeof useCreateEvent>
  onStepPress: (event: MouseEvent) => void
}) {
  const { t } = useTranslation("events")
  const { form, step, goBack, modules, setModules, isFree, submit } = useNewEventForm(
    organizations,
    events,
    create,
  )

  return (
    <Form {...form}>
      <form
        noValidate
        onSubmit={submit}
        className="flex flex-col gap-4"
      >
        <DialogStep
          step={step}
          total={2}
          title={step === 1 ? t("new.form.heading") : t("new.form.modulesStep")}
        />
        {step === 1 ? (
          <>
            <NewEventBasics organizations={organizations} />
            <NewEventDetails />
            <p className="text-sm text-muted-foreground">{t("new.form.required")}</p>
          </>
        ) : (
          <NewEventModules
            isFree={isFree}
            modules={modules}
            onChange={setModules}
            isDisabled={create.isPending}
          />
        )}

        {create.isError ? (
          <Alert variant="destructive">
            <CircleAlert />
            <AlertDescription>{create.error.message}</AlertDescription>
          </Alert>
        ) : null}

        <NewEventFormFooter
          step={step}
          isPending={create.isPending}
          onBack={goBack}
          onStepPress={onStepPress}
        />
      </form>
    </Form>
  )
}
