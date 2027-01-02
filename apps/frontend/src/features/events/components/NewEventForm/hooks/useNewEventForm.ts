import { useMemo, useState } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { useNavigate } from "@tanstack/react-router"
import type { TFunction } from "i18next"
import { useForm, useWatch } from "react-hook-form"
import { useTranslation } from "react-i18next"
import { z } from "zod"

import { ROUTES } from "@/app/routes"
import { NO_OPTIONAL_MODULES } from "@/lib/event-modules"
import { notify } from "@/lib/notify"

import type { OrganizerEvent } from "@/features/events/api/events"
import type { OrganizationSummary } from "@/features/events/api/organizations"
import type { useCreateEvent } from "@/features/events/hooks/useCreateEvent"

const createSchema = (t: TFunction<"events">) =>
  z.object({
    organizationId: z.string().min(1),
    name: z.string().trim().min(1, t("new.form.nameRequired")),
    location: z.string(),
    description: z.string(),
  })

export type NewEventFormValues = z.infer<ReturnType<typeof createSchema>>

export function useNewEventForm(
  organizations: OrganizationSummary[],
  events: OrganizerEvent[],
  create: ReturnType<typeof useCreateEvent>,
) {
  const { t } = useTranslation("events")
  const navigate = useNavigate()
  const schema = useMemo(() => createSchema(t), [t])
  const form = useForm<NewEventFormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      organizationId: organizations[0]?.id ?? "",
      name: "",
      location: "",
      description: "",
    },
  })

  const [step, setStep] = useState<1 | 2>(1)
  const [modules, setModules] = useState(NO_OPTIONAL_MODULES)
  // Taken once: creating refetches the events, which must not turn the open dialog into a paid one.
  const [organizationsWithEvent] = useState(
    () => new Set(events.map((event) => event.organizationId)),
  )
  const organizationId = useWatch({ control: form.control, name: "organizationId" })
  const isFree =
    organizations.some((org) => org.id === organizationId && org.firstEventEligible) &&
    !organizationsWithEvent.has(organizationId)

  const createFrom = (values: NewEventFormValues) =>
    create.mutate(
      {
        organizationId: values.organizationId,
        name: values.name,
        location: values.location,
        description: values.description,
        // A stale „free“ dialog must not order paid modules: the server decides what is free.
        modules: isFree ? undefined : modules,
      },
      {
        onSuccess: (event) => {
          // A co-organizer can create the organization's free event while this dialog is open.
          if (isFree && !event.isFree) {
            notify.warning(t("list.createdPaid", { name: event.name }))
          } else {
            notify.success(t("list.created", { name: event.name }))
          }
          void navigate({ to: ROUTES.organizer.events, search: { created: event.id } })
        },
      },
    )

  // Every field is in the first step, so passing validation there is what opens the second one.
  const submit = form.handleSubmit((values) => {
    if (step === 1) setStep(2)
    else createFrom(values)
  })

  const goBack = () => {
    create.reset()
    setStep(1)
  }

  return { form, step, goBack, modules, setModules, isFree, submit }
}
