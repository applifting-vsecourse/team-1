import { CircleAlert } from "lucide-react"
import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { DialogClose } from "@/components/ui/dialog"
import { Form } from "@/components/ui/form"

import type { OrganizerEvent } from "@/features/events/api/events"
import type { OrganizationSummary } from "@/features/events/api/organizations"
import { useNewEventForm } from "@/features/events/components/NewEventForm/hooks/useNewEventForm"
import type { useCreateEvent } from "@/features/events/hooks/useCreateEvent"

import { NewEventBasics } from "./NewEventBasics"
import { NewEventDetails } from "./NewEventDetails"
import { NewEventModules } from "./NewEventModules"

export function NewEventForm({
  organizations,
  events,
  create,
}: {
  organizations: OrganizationSummary[]
  events: OrganizerEvent[]
  create: ReturnType<typeof useCreateEvent>
}) {
  const { t } = useTranslation(["events", "common"])
  const { form, modules, setModules, isFree, onSubmit } = useNewEventForm(
    organizations,
    events,
    create,
  )

  return (
    <Form {...form}>
      <form
        noValidate
        onSubmit={form.handleSubmit(onSubmit)}
        className="flex flex-col gap-4"
      >
        <NewEventBasics organizations={organizations} />
        <NewEventDetails />
        <NewEventModules
          isFree={isFree}
          modules={modules}
          onChange={setModules}
          isDisabled={create.isPending}
        />
        <p className="text-sm text-muted-foreground">{t("new.form.required")}</p>

        {create.isError ? (
          <Alert variant="destructive">
            <CircleAlert />
            <AlertDescription>{create.error.message}</AlertDescription>
          </Alert>
        ) : null}

        <div className="flex flex-col-reverse gap-3 sm:grid sm:grid-cols-2">
          <DialogClose asChild>
            <Button
              type="button"
              variant="ghost"
              size="lg"
              disabled={create.isPending}
            >
              {t("new.cancel")}
            </Button>
          </DialogClose>
          <PendingButton
            type="submit"
            size="lg"
            isPending={create.isPending}
          >
            {create.isPending ? t("state.saving", { ns: "common" }) : t("new.form.submit")}
          </PendingButton>
        </div>
      </form>
    </Form>
  )
}
