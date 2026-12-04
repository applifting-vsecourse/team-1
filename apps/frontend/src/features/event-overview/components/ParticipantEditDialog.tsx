import { useMemo, type ReactNode } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { Controller, useForm, useWatch } from "react-hook-form"
import { useTranslation } from "react-i18next"
import type { z } from "zod"

import { PendingButton } from "@/components/atoms/PendingButton"
import { DateField } from "@/components/molecules/DateField"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Dialog,
  DialogContent,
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
  MAX_NAME_LENGTH,
  phoneSchema,
} from "@/lib/participant-schema"
import { MAX_PHONE_INPUT_LENGTH, normalizePhone } from "@/lib/phone"
import { MAX_PRONOUNS_LENGTH } from "@/lib/pronouns"

import {
  saveApplicationDetails,
  type PaymentApplication,
} from "@/features/event-overview/api/payments"
import { overviewKeys } from "@/features/event-overview/api/queryKeys"

type ParticipantEditDialogProps = {
  application: Pick<
    PaymentApplication,
    | "id"
    | "firstName"
    | "lastName"
    | "pronouns"
    | "birthDate"
    | "gender"
    | "email"
    | "phone"
    | "individualAccommodation"
    | "accommodationRequest"
  >
  onClose: () => void
}

/**
 * An organizer edits the participant's details in a dialog (#515, variant A): name, date of birth,
 * phone and the request for individual accommodation. Gender and the application's e-mail are
 * shown as text because they can't change. Validated here and again by the server; the error of
 * the server stays in the dialog, the saved change shows up in the detail and the history.
 */
// Figma (Design system): #515 Varianta A · Dialog Upravit údaje účastníka · https://www.figma.com/design/P7CQo6rDSptsyLvCR55b8J/Design-system?node-id=26114-1207 (360 px: node-id=26111-127436)
export function ParticipantEditDialog({ application, onClose }: ParticipantEditDialogProps) {
  const { t } = useTranslation("eventOverview")
  const client = useQueryClient()
  const schema = useMemo(
    () =>
      createParticipantSchema({
        firstNameRequired: t("editDetails.firstNameRequired"),
        lastNameRequired: t("editDetails.lastNameRequired"),
        birthDateInvalid: t("editDetails.birthDateInvalid"),
        accommodationRequestTooLong: t("editDetails.noteTooLong"),
      }).safeExtend({ phone: phoneSchema(t("editDetails.phoneInvalid")) }),
    [t],
  )
  const form = useForm<z.input<typeof schema>, unknown, z.output<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: {
      firstName: application.firstName,
      lastName: application.lastName,
      pronouns: application.pronouns ?? "",
      birthDate: application.birthDate,
      phone: application.phone ?? "",
      individualAccommodation: application.individualAccommodation,
      accommodationRequest: application.accommodationRequest ?? "",
    },
  })
  const { errors } = form.formState
  const hasAccommodation = useWatch({ control: form.control, name: "individualAccommodation" })

  const mutation = useMutation({
    mutationFn: (values: z.output<typeof schema>) =>
      saveApplicationDetails(application.id, {
        ...((values.pronouns ?? "") !== (application.pronouns ?? "")
          ? { pronouns: values.pronouns ?? null }
          : {}),
        firstName: values.firstName,
        lastName: values.lastName,
        birthDate: values.birthDate,
        phone: normalizePhone(values.phone),
        individualAccommodation: values.individualAccommodation,
        // The note belongs to the request: without it none is sent.
        accommodationRequest: values.individualAccommodation
          ? values.accommodationRequest.trim() || null
          : null,
      }),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: overviewKeys.all() })
      notify.success(t("editDetails.saved"))
      onClose()
    },
  })

  const submit = form.handleSubmit((values) => {
    if (!mutation.isPending) mutation.mutate(values)
  })

  return (
    <Dialog
      open
      onOpenChange={(isOpen) => {
        if (!isOpen && !mutation.isPending) onClose()
      }}
    >
      <DialogContent
        className="gap-5 overflow-y-auto sm:max-w-160"
        aria-describedby={undefined}
      >
        <DialogHeader>
          <DialogTitle className="pr-8 text-xl tracking-tight md:text-2xl">
            {t("editDetails.title")}
          </DialogTitle>
        </DialogHeader>
        <form
          noValidate
          onSubmit={(event) => void submit(event)}
          className="flex flex-col gap-5"
        >
          {mutation.error ? (
            <Alert variant="destructive">
              <AlertTitle className="line-clamp-none">{t("editDetails.saveError")}</AlertTitle>
              <AlertDescription>{mutation.error.message}</AlertDescription>
            </Alert>
          ) : null}
          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              id="edit-first-name"
              label={t("editDetails.firstName")}
              error={errors.firstName?.message}
            >
              <Input
                id="edit-first-name"
                autoComplete="off"
                maxLength={MAX_NAME_LENGTH}
                aria-invalid={errors.firstName !== undefined}
                aria-describedby={errors.firstName ? "edit-first-name-error" : undefined}
                className="h-12"
                {...form.register("firstName")}
              />
            </Field>
            <Field
              id="edit-last-name"
              label={t("editDetails.lastName")}
              error={errors.lastName?.message}
            >
              <Input
                id="edit-last-name"
                autoComplete="off"
                maxLength={MAX_NAME_LENGTH}
                aria-invalid={errors.lastName !== undefined}
                aria-describedby={errors.lastName ? "edit-last-name-error" : undefined}
                className="h-12"
                {...form.register("lastName")}
              />
            </Field>
            <Field
              id="edit-birth-date"
              label={t("editDetails.birthDate")}
              error={errors.birthDate?.message}
            >
              <Controller
                control={form.control}
                name="birthDate"
                render={({ field }) => (
                  <DateField
                    id="edit-birth-date"
                    min={EARLIEST_BIRTH_DATE}
                    max={latestBirthDate()}
                    aria-invalid={errors.birthDate !== undefined}
                    aria-describedby={errors.birthDate ? "edit-birth-date-error" : undefined}
                    className="h-12"
                    {...field}
                  />
                )}
              />
            </Field>
            <Field
              id="edit-pronouns"
              label={t("participant.pronouns")}
            >
              <Input
                id="edit-pronouns"
                maxLength={MAX_PRONOUNS_LENGTH}
                {...form.register("pronouns")}
              />
            </Field>
            <Field
              id="edit-phone"
              label={t("editDetails.phone")}
              error={errors.phone?.message}
            >
              <Input
                id="edit-phone"
                type="tel"
                maxLength={MAX_PHONE_INPUT_LENGTH}
                aria-invalid={errors.phone !== undefined}
                aria-describedby={errors.phone ? "edit-phone-error" : undefined}
                className="h-12"
                {...form.register("phone")}
              />
            </Field>
          </div>
          <div className="flex flex-col gap-3 border-t pt-5">
            <div className="flex min-h-6 items-center gap-3">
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
                className="cursor-pointer font-normal"
              >
                {t("editDetails.individualAccommodation")}
              </Label>
            </div>
            {hasAccommodation ? (
              <Field
                id="edit-accommodation-note"
                label={t("editDetails.note")}
                error={errors.accommodationRequest?.message}
              >
                <Textarea
                  id="edit-accommodation-note"
                  aria-invalid={errors.accommodationRequest !== undefined}
                  aria-describedby={
                    errors.accommodationRequest ? "edit-accommodation-note-error" : undefined
                  }
                  className="min-h-32"
                  {...form.register("accommodationRequest")}
                />
              </Field>
            ) : null}
          </div>
          <dl className="grid gap-3 rounded-md bg-muted p-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1">
              <dt className="text-sm text-muted-foreground">{t("editDetails.gender")}</dt>
              <dd>
                {t(application.gender === "FEMALE" ? "manual.genderFemale" : "manual.genderMale")}
              </dd>
            </div>
            <div className="flex flex-col gap-1">
              <dt className="text-sm text-muted-foreground">{t("editDetails.email")}</dt>
              <dd className="break-words">{application.email}</dd>
            </div>
          </dl>
          <p className="border-t pt-4 text-sm text-muted-foreground">
            {t("editDetails.afterSave")}
          </p>
          <DialogFooter className="sm:[&>*]:flex-1">
            <Button
              type="button"
              variant="outline"
              size="lg"
              disabled={mutation.isPending}
              onClick={onClose}
            >
              {t("editDetails.cancel")}
            </Button>
            <PendingButton
              isPending={mutation.isPending}
              type="submit"
              size="lg"
            >
              {t(mutation.isPending ? "editDetails.saving" : "editDetails.save")}
            </PendingButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

/** A label, its control and the error under it (announced as an alert). */
function Field({
  id,
  label,
  error,
  children,
}: {
  id: string
  label: string
  error?: string
  children: ReactNode
}) {
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>{label}</Label>
      {children}
      {error ? (
        <p
          id={`${id}-error`}
          role="alert"
          className="text-sm text-destructive"
        >
          {error}
        </p>
      ) : null}
    </div>
  )
}
