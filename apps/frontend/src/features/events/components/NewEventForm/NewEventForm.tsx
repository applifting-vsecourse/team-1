import { CircleAlert } from "lucide-react"
import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { DialogClose } from "@/components/ui/dialog"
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

import type { OrganizerEvent } from "@/features/events/api/events"
import type { OrganizationSummary } from "@/features/events/api/organizations"
import { useNewEventForm } from "@/features/events/components/NewEventForm/hooks/useNewEventForm"
import { type useCreateEvent } from "@/features/events/hooks/useCreateEvent"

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
