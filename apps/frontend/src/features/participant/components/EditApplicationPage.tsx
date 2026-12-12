import { useMemo, useState } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Link, useBlocker, useNavigate } from "@tanstack/react-router"
import { TriangleAlert } from "lucide-react"
import { Controller, useForm, useWatch } from "react-hook-form"
import { useTranslation } from "react-i18next"
import type { z } from "zod"

import { ROUTES } from "@/app/routes"
import { BackLink } from "@/components/atoms/BackLink"
import { CharacterCounter } from "@/components/atoms/CharacterCounter"
import { HeadingBand } from "@/components/atoms/HeadingBand"
import { PendingButton } from "@/components/atoms/PendingButton"
import { DateField } from "@/components/molecules/DateField"
import { LoadingState } from "@/components/molecules/LoadingState"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { notify } from "@/lib/notify"
import {
  createParticipantSchema,
  EARLIEST_BIRTH_DATE,
  latestBirthDate,
  MAX_ACCOMMODATION_NOTE_LENGTH,
  MAX_NAME_LENGTH,
  phoneSchema,
} from "@/lib/participant-schema"
import { MAX_PHONE_INPUT_LENGTH, normalizePhone } from "@/lib/phone"
import { MAX_PRONOUNS_LENGTH } from "@/lib/pronouns"
import { participantKeys } from "@/lib/queryKeys"

import {
  applicationEditQueryOptions,
  saveApplicationEdit,
  type EditableApplication,
  type EditApplicationInput,
} from "@/features/participant/api/applicationEdit"

// Figma (Design system v2): US-34 / Upravit údaje · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=20491-16159 (360 px: 20491-16398); Chyba uložení 20491-17377 (360 px: 20491-17622)
// Figma (Design system v2): #38 individuální řešení ubytování · nezaškrtnuto node-id=25586-32206 (360 px: 25586-32330); zaškrtnuto s poznámkou 25586-32411 (360 px: 25586-32543); chyba 25586-32632 (360 px: 25586-32768)
// Figma (Design system v2): #516 Úprava zájmen přihlašovatelem · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27282-154622 (360 px: node-id=27282-154730)
// Figma (Design system v2): Upravit přihlášku · Zrušit vedle Uložit · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28352-67768 / https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28352-68115
export function EditApplicationPage({ applicationId }: { applicationId: string }) {
  const { t } = useTranslation("participant")
  const query = useQuery(applicationEditQueryOptions(applicationId))
  if (query.isPending) return <LoadingState />
  const loadError = query.error ? (
    <Alert variant="destructive">
      <AlertTitle>{t("edit.loadError")}</AlertTitle>
      <AlertDescription>
        <Button
          variant="outline"
          onClick={() => void query.refetch()}
        >
          {t("edit.retry")}
        </Button>
      </AlertDescription>
    </Alert>
  ) : null
  if (!query.data) return loadError ?? <LoadingState />
  return (
    <>
      {loadError}
      <EditForm
        applicationId={applicationId}
        initial={query.data}
      />
    </>
  )
}

/** What the form holds: the server's values, with no value as an empty field. */
const toFormValues = (application: EditableApplication) => ({
  firstName: application.firstName,
  lastName: application.lastName,
  birthDate: application.birthDate,
  pronouns: application.pronouns ?? "",
  phone: application.phone ?? "",
  individualAccommodation: application.individualAccommodation,
  accommodationRequest: application.accommodationRequest ?? "",
})

const nullableTrimmed = (value: string | null | undefined) => {
  const trimmed = value?.trim()
  return trimmed?.length ? trimmed : null
}

function EditForm({
  applicationId,
  initial,
}: {
  applicationId: string
  initial: EditableApplication
}) {
  const { t } = useTranslation("participant")
  const client = useQueryClient()
  const navigate = useNavigate()
  const detail = { to: ROUTES.participant.application, params: { applicationId } } as const
  // An empty name is stopped by the browser (`required`), so the form has no message for it.
  const schema = useMemo(
    () =>
      createParticipantSchema({
        birthDateInvalid: t("edit.birthDateInvalid"),
        accommodationRequestTooLong: t("edit.accommodationRequestTooLong"),
      }).safeExtend({ phone: phoneSchema(t("edit.phoneInvalid")) }),
    [t],
  )
  const serverValues = useMemo(() => toFormValues(initial), [initial])
  const form = useForm<z.input<typeof schema>, unknown, z.output<typeof schema>>({
    resolver: zodResolver(schema),
    // Untouched fields follow refreshed server data; only local edits override it.
    values: serverValues,
    resetOptions: { keepDirtyValues: true },
  })
  const { errors } = form.formState
  const [firstName, lastName, birthDate, pronouns, phone, hasAccommodation, note] = useWatch({
    control: form.control,
    name: [
      "firstName",
      "lastName",
      "birthDate",
      "pronouns",
      "phone",
      "individualAccommodation",
      "accommodationRequest",
    ],
  })
  const [failedFields, setFailedFields] = useState<Record<
    Exclude<keyof EditApplicationInput, "individualAccommodation">,
    boolean
  > | null>(null)
  const mutation = useMutation({
    mutationFn: (values: z.output<typeof schema>) =>
      saveApplicationEdit(applicationId, {
        firstName: values.firstName,
        lastName: values.lastName,
        birthDate: values.birthDate,
        ...(isPronounsChanged ? { pronouns: values.pronouns ?? null } : {}),
        phone: normalizePhone(values.phone) === null ? null : values.phone.trim(),
        individualAccommodation: values.individualAccommodation,
        // The note belongs to the request: without it none is sent.
        accommodationRequest: values.individualAccommodation ? values.accommodationRequest : null,
      }),
    onSuccess: async () => {
      // The result is a toast over the application detail; there is no result page.
      notify.success(t("edit.toast.saved"), t("edit.toast.organizerNotified"))
      // The save is done, so leaving the form must not ask to discard the changes.
      await navigate({ ...detail, ignoreBlocker: true })
      await client.invalidateQueries({ queryKey: participantKeys.applications() })
    },
  })
  const isAccommodationChanged =
    hasAccommodation !== initial.individualAccommodation ||
    (hasAccommodation ? nullableTrimmed(note) : null) !== initial.accommodationRequest
  const isPronounsChanged = nullableTrimmed(pronouns) !== initial.pronouns
  const isChanged =
    firstName.trim() !== initial.firstName ||
    lastName.trim() !== initial.lastName ||
    birthDate !== initial.birthDate ||
    isPronounsChanged ||
    normalizePhone(phone) !== normalizePhone(initial.phone) ||
    isAccommodationChanged
  const blocker = useBlocker({
    shouldBlockFn: ({ current, next }) => current.pathname !== next.pathname,
    disabled: !isChanged || mutation.isSuccess,
    withResolver: true,
  })
  const changed = {
    firstName: firstName.trim() !== initial.firstName,
    lastName: lastName.trim() !== initial.lastName,
    birthDate: birthDate !== initial.birthDate,
    pronouns: isPronounsChanged,
    phone: normalizePhone(phone) !== normalizePhone(initial.phone),
    accommodationRequest: isAccommodationChanged,
  }
  const visibleFields = mutation.isError && failedFields ? failedFields : changed
  const shouldShowPersonalCard =
    !mutation.isError ||
    visibleFields.firstName ||
    visibleFields.lastName ||
    visibleFields.birthDate ||
    visibleFields.pronouns
  const phoneField = (
    <div className="flex flex-col gap-2">
      <Label htmlFor="edit-phone">{t("edit.phone")}</Label>
      <Input
        id="edit-phone"
        type="tel"
        maxLength={MAX_PHONE_INPUT_LENGTH}
        aria-invalid={errors.phone !== undefined}
        aria-describedby={errors.phone ? "edit-phone-error" : undefined}
        className="h-12"
        {...form.register("phone")}
      />
      {errors.phone ? (
        <p
          id="edit-phone-error"
          role="alert"
          className="text-sm text-destructive"
        >
          {errors.phone.message}
        </p>
      ) : null}
    </div>
  )

  return (
    <form
      className="flex w-full flex-col gap-6"
      onSubmit={(event) =>
        void form.handleSubmit((values) => {
          setFailedFields(changed)
          mutation.mutate(values)
        })(event)
      }
    >
      {/* Figma v2: edit application · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=20491-16159 (mobile 20491-16398). */}
      {/* Figma v2: Discard edits · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK?node-id=22540-121751 (mobile 22540-121810). */}
      {blocker.status === "blocked" && (
        <Dialog
          open
          onOpenChange={(isOpen) => {
            if (!isOpen) blocker.reset()
          }}
        >
          <DialogContent className="sm:max-w-160">
            <DialogHeader>
              <DialogTitle>{t("edit.discardTitle")}</DialogTitle>
              <DialogDescription>{t("edit.discardDescription")}</DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={blocker.reset}
              >
                {t("edit.keepEditing")}
              </Button>
              <Button
                type="button"
                variant="destructive"
                onClick={blocker.proceed}
              >
                {t("edit.discard")}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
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
            <AlertDescription>{t("edit.valuesPreserved")}</AlertDescription>
          </Alert>
        ) : null}
        {shouldShowPersonalCard ? (
          <Card className="gap-5 p-4 md:p-5">
            <h2 className="text-2xl font-bold tracking-tight">{t("edit.participant")}</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              {!mutation.isError || visibleFields.firstName ? (
                <div className="flex flex-col gap-2">
                  <Label htmlFor="edit-first-name">{t("edit.firstName")}</Label>
                  <Input
                    id="edit-first-name"
                    required
                    maxLength={MAX_NAME_LENGTH}
                    className="h-12"
                    {...form.register("firstName")}
                  />
                </div>
              ) : null}
              {!mutation.isError || visibleFields.lastName ? (
                <div className="flex flex-col gap-2">
                  <Label htmlFor="edit-last-name">{t("edit.lastName")}</Label>
                  <Input
                    id="edit-last-name"
                    required
                    maxLength={MAX_NAME_LENGTH}
                    className="h-12"
                    {...form.register("lastName")}
                  />
                </div>
              ) : null}
            </div>
            {!mutation.isError || visibleFields.birthDate ? (
              <div className="flex flex-col gap-2">
                <Label htmlFor="edit-birth-date">{t("edit.birthDate")}</Label>
                <Controller
                  control={form.control}
                  name="birthDate"
                  render={({ field }) => (
                    <DateField
                      id="edit-birth-date"
                      required
                      min={EARLIEST_BIRTH_DATE}
                      max={latestBirthDate()}
                      aria-invalid={errors.birthDate !== undefined}
                      aria-describedby={errors.birthDate ? "edit-birth-date-error" : undefined}
                      className="h-12"
                      {...field}
                    />
                  )}
                />
                {errors.birthDate ? (
                  <p
                    id="edit-birth-date-error"
                    role="alert"
                    className="text-sm text-destructive"
                  >
                    {errors.birthDate.message}
                  </p>
                ) : null}
              </div>
            ) : null}
            {!mutation.isError || visibleFields.pronouns ? (
              <div className="flex flex-col gap-2">
                <Label htmlFor="edit-pronouns">{t("edit.pronouns")}</Label>
                <Input
                  id="edit-pronouns"
                  maxLength={MAX_PRONOUNS_LENGTH}
                  className="h-12"
                  {...form.register("pronouns")}
                />
              </div>
            ) : null}
          </Card>
        ) : null}
        {!mutation.isError || visibleFields.phone ? (
          <Card className="gap-4 p-4">
            <h2 className="text-2xl font-bold tracking-tight">{t("edit.contactHeading")}</h2>
            {phoneField}
            <p className="text-sm text-muted-foreground">{t("edit.contactHint")}</p>
          </Card>
        ) : null}
        {!mutation.isError || visibleFields.accommodationRequest ? (
          <Card className="gap-4 p-4">
            <h2 className="text-2xl font-bold tracking-tight">{t("edit.accommodationHeading")}</h2>
            <div className="flex min-h-control items-center gap-3">
              <Controller
                control={form.control}
                name="individualAccommodation"
                render={({ field }) => (
                  <Checkbox
                    id="edit-individual-accommodation"
                    className="size-5"
                    ref={field.ref}
                    checked={field.value}
                    onCheckedChange={(isChecked) => field.onChange(isChecked === true)}
                    onBlur={field.onBlur}
                  />
                )}
              />
              <Label
                htmlFor="edit-individual-accommodation"
                className="flex-1 cursor-pointer self-stretch leading-5 font-normal"
              >
                {t("edit.individualAccommodation")}
              </Label>
            </div>
            {hasAccommodation ? (
              <div className="flex flex-col gap-2">
                <Label htmlFor="edit-accommodation">{t("edit.accommodationRequest")}</Label>
                <Textarea
                  id="edit-accommodation"
                  aria-invalid={errors.accommodationRequest !== undefined}
                  aria-describedby={
                    errors.accommodationRequest ? "edit-accommodation-error" : undefined
                  }
                  className="min-h-32"
                  {...form.register("accommodationRequest", {
                    // The limit shows while typing, not only after a save.
                    onChange: () => void form.trigger("accommodationRequest"),
                  })}
                />
                <div className="flex items-start gap-3">
                  <p className="flex-1 text-sm text-muted-foreground">
                    {t("edit.accommodationRequestHint")}
                  </p>
                  {errors.accommodationRequest ? (
                    <p
                      id="edit-accommodation-error"
                      className="text-sm text-destructive"
                    >
                      {errors.accommodationRequest.message}
                    </p>
                  ) : null}
                  <CharacterCounter
                    count={note.length}
                    max={MAX_ACCOMMODATION_NOTE_LENGTH}
                  />
                </div>
              </div>
            ) : null}
            {/* The hint sits under the last control — the checkbox, or the note when ticked. */}
            <div className="flex flex-col gap-1">
              <p className="text-sm text-muted-foreground">
                {t("edit.individualAccommodationHint")}
              </p>
              <p className="text-sm text-muted-foreground">
                {t("edit.individualAccommodationFriends")}
              </p>
            </div>
          </Card>
        ) : null}
        <div className="flex flex-col gap-3 sm:flex-row-reverse">
          <PendingButton
            isPending={mutation.isPending}
            type="submit"
            size="lg"
            className="w-full sm:w-55"
            disabled={mutation.isPending || !isChanged}
          >
            {t(mutation.isError ? "edit.retry" : "edit.save")}
          </PendingButton>
          {!mutation.isError ? (
            <Button
              asChild
              variant="outline"
              size="lg"
              className="w-full sm:w-55"
            >
              <Link {...detail}>{t("edit.cancel")}</Link>
            </Button>
          ) : null}
        </div>
      </div>
    </form>
  )
}
