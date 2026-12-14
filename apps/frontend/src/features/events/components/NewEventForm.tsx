import { useMemo, useState } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { useQuery } from "@tanstack/react-query"
import { useNavigate } from "@tanstack/react-router"
import type { TFunction } from "i18next"
import { CircleAlert } from "lucide-react"
import { useForm, useWatch } from "react-hook-form"
import { useTranslation } from "react-i18next"
import { z } from "zod"

import { ROUTES } from "@/app/routes"
import { PendingButton } from "@/components/atoms/PendingButton"
import { ErrorState } from "@/components/molecules/ErrorState"
import { LoadingState } from "@/components/molecules/LoadingState"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { ALL_MODULES_ON, NO_OPTIONAL_MODULES } from "@/lib/event-modules"
import { formatCzk } from "@/lib/money"
import { notify } from "@/lib/notify"

import { eventsQueryOptions, type OrganizerEvent } from "@/features/events/api/events"
import {
  myOrganizationsQueryOptions,
  type OrganizationSummary,
} from "@/features/events/api/organizations"
import { EventModuleList } from "@/features/events/components/EventModuleList"
import { useCreateEvent } from "@/features/events/hooks/useCreateEvent"

const createSchema = (t: TFunction<"events">) =>
  z.object({
    organizationId: z.string().min(1),
    name: z.string().trim().min(1, t("new.form.nameRequired")),
    location: z.string(),
    description: z.string(),
  })

type FormValues = z.infer<ReturnType<typeof createSchema>>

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
          <NewEventCard
            organizations={organizations.data}
            events={freshEvents}
            create={create}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  )
}

function NewEventCard({
  organizations,
  events,
  create,
}: {
  organizations: OrganizationSummary[]
  events: OrganizerEvent[]
  create: ReturnType<typeof useCreateEvent>
}) {
  const { t } = useTranslation(["events", "common"])
  const navigate = useNavigate()
  const schema = useMemo(() => createSchema(t), [t])
  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      organizationId: organizations[0]?.id ?? "",
      name: "",
      location: "",
      description: "",
    },
  })

  const [modules, setModules] = useState(NO_OPTIONAL_MODULES)
  // Taken once: creating refetches the events, which must not turn the open dialog into a paid one.
  const [organizationsWithEvent] = useState(
    () => new Set(events.map((event) => event.organizationId)),
  )
  const organizationId = useWatch({ control: form.control, name: "organizationId" })
  const isFree = !organizationsWithEvent.has(organizationId)

  const onSubmit = (values: FormValues) =>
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

  return (
    <Form {...form}>
      <form
        noValidate
        onSubmit={form.handleSubmit(onSubmit)}
        className="flex flex-col gap-4"
      >
        <FormField
          control={form.control}
          name="name"
          render={({ field }) => (
            <FormItem>
              <FormLabel className="data-[error=true]:text-foreground">
                {t("new.form.name")}
              </FormLabel>
              <FormControl>
                <Input
                  autoComplete="off"
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="organizationId"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t("new.form.organization")}</FormLabel>
              <Select
                value={field.value}
                onValueChange={field.onChange}
              >
                <FormControl>
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  {organizations.map((organization) => (
                    <SelectItem
                      key={organization.id}
                      value={organization.id}
                    >
                      {organization.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="location"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t("new.form.location")}</FormLabel>
              <FormControl>
                <Input
                  autoComplete="off"
                  {...field}
                />
              </FormControl>
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="description"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t("new.form.description")}</FormLabel>
              <FormControl>
                <Textarea
                  className="min-h-32"
                  {...field}
                />
              </FormControl>
            </FormItem>
          )}
        />
        {/* Figma (Design system v2): #1144 / Vytvořit akci · první akce organizace zdarma · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28351-272999 (360 px: node-id=28351-273107) */}
        <fieldset className="flex flex-col gap-2 border-t border-border pt-4">
          <legend className="float-left mb-2 flex w-full items-center gap-2 text-lg font-semibold">
            {t("modules.title")}
            {isFree ? <Badge variant="neutral">{t("fee.free")}</Badge> : null}
          </legend>
          <p className="text-sm text-muted-foreground">
            {isFree ? t("modules.freeIntro") : t("modules.intro")}
          </p>
          <EventModuleList
            idPrefix="new-event-modules"
            value={isFree ? ALL_MODULES_ON : modules}
            onChange={setModules}
            lockedOn={isFree ? ALL_MODULES_ON : undefined}
            isFree={isFree}
            isDisabled={create.isPending}
          />
          <p className="text-sm text-muted-foreground">
            {t("modules.vatNote")}{" "}
            {isFree ? t("modules.freeFee", { fee: formatCzk(0) }) : t("modules.creationNote")}
          </p>
        </fieldset>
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
