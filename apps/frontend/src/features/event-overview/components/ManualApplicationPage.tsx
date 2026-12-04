import { useMemo, useState } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Link } from "@tanstack/react-router"
import type { TFunction } from "i18next"
import { Controller, useForm, useWatch, type FieldError, type Resolver } from "react-hook-form"
import { useTranslation } from "react-i18next"
import { z } from "zod"

import { ROUTES } from "@/app/routes"
import { TermPrice } from "@/components/atoms/MoneyAmount"
import { PendingButton } from "@/components/atoms/PendingButton"
import { Seo } from "@/components/atoms/Seo"
import { DateField } from "@/components/molecules/DateField"
import { ErrorState } from "@/components/molecules/ErrorState"
import { LoadingState } from "@/components/molecules/LoadingState"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { formatDateRange } from "@/lib/date"
import { formatCzk } from "@/lib/money"
import {
  contactEmailSchema,
  createParticipantSchema,
  EARLIEST_BIRTH_DATE,
  genderSchema,
  latestBirthDate,
  MAX_NAME_LENGTH,
  phoneSchema,
} from "@/lib/participant-schema"
import { MAX_PHONE_INPUT_LENGTH, normalizePhone } from "@/lib/phone"
import { MAX_PRONOUNS_LENGTH } from "@/lib/pronouns"
import { eventKeys } from "@/lib/queryKeys"
import { termTitle } from "@/lib/term-label"

import {
  createManualApplication,
  type ManualApplicationInput,
} from "@/features/event-overview/api/manualApplication"
import { occupancyQueryOptions } from "@/features/event-overview/api/occupancy"
import { overviewKeys } from "@/features/event-overview/api/queryKeys"
import { termStatusesQueryOptions } from "@/features/event-overview/api/termStatus"

const STATUSES = ["CONFIRMED", "WAITLISTED"] as const
type Status = (typeof STATUSES)[number]

const createManualApplicationSchema = (t: TFunction<["eventOverview", "common"]>) =>
  createParticipantSchema({
    firstNameRequired: t("manual.nameRequired"),
    lastNameRequired: t("manual.nameRequired"),
    birthDateInvalid: t("manual.invalidDate"),
    accommodationRequestTooLong: t("manual.noteTooLong"),
  }).safeExtend({
    gender: genderSchema(t("manual.chooseGender")),
    phone: phoneSchema(t("manual.invalidPhone")),
    email: contactEmailSchema(t("manual.invalidEmail")),
    consent: z.boolean().refine((isConsented) => isConsented, t("manual.consentRequired")),
    statuses: z
      .record(z.string(), z.enum(STATUSES).optional())
      .refine((statuses) => Object.values(statuses).some(Boolean), t("manual.selectTerms")),
  })

type ManualApplicationValues = z.output<ReturnType<typeof createManualApplicationSchema>>
/** What the organizer is still filling in: no gender is chosen yet. */
type Draft = Omit<z.input<ReturnType<typeof createManualApplicationSchema>>, "gender"> & {
  gender?: ManualApplicationValues["gender"]
}

const emptyDraft: Draft = {
  firstName: "",
  lastName: "",
  pronouns: "",
  birthDate: "",
  individualAccommodation: false,
  accommodationRequest: "",
  email: "",
  phone: "",
  consent: false,
  statuses: {},
}

// Figma (Design system v2): #653 / Ruční přidání přihlášky / Desktop · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27282-118060
// Figma (Design system v2): #653 / Ruční přidání přihlášky / Mobil · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27282-118184
// Figma (Design system v2): #653 / Souhrn a vytvoření · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27282-118098
// Figma (Design system): #518 Individuální ubytování v ručním přidání · s požadavkem, desktop https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27190-3974 · mobil 360 px node-id=27190-4330 · bez požadavku, desktop node-id=27190-4151 · mobil node-id=27190-4448
// Figma (Design system): #83 / Přidat přihlášku / Desktop · https://www.figma.com/design/P7CQo6rDSptsyLvCR55b8J/Design-system?node-id=19786-51095
// Figma (Design system): #83 / Přidat přihlášku / Mobile · https://www.figma.com/design/P7CQo6rDSptsyLvCR55b8J/Design-system?node-id=19786-51298
// Figma (Design system): #83 / Potvrzení nad kapacitu / Desktop · https://www.figma.com/design/P7CQo6rDSptsyLvCR55b8J/Design-system?node-id=19786-51429
// Figma (Design system): #83 / Potvrzení nad kapacitu / Mobile · https://www.figma.com/design/P7CQo6rDSptsyLvCR55b8J/Design-system?node-id=19786-51584
// Figma (Design system): #83 / Přihláška byla vytvořena / Desktop · https://www.figma.com/design/P7CQo6rDSptsyLvCR55b8J/Design-system?node-id=19786-51667
// Figma (Design system): #83 / Přihláška byla vytvořena / Mobile · https://www.figma.com/design/P7CQo6rDSptsyLvCR55b8J/Design-system?node-id=19786-51808
type TermOption = {
  id: string
  name: string | null
  startsOn: string
  endsOn: string
  priceCzk: number
}

export function ManualApplicationPage({
  eventId,
  eventName,
  terms,
  organizerName,
}: {
  eventId: string
  eventName: string
  terms: TermOption[]
  organizerName: string
}) {
  const { t } = useTranslation(["eventOverview", "common"])
  const occupancy = useQuery(occupancyQueryOptions(eventId))
  const client = useQueryClient()
  const schema = useMemo(() => createManualApplicationSchema(t), [t])
  const form = useForm<Draft, unknown, ManualApplicationValues>({
    // The schema is the stricter twin of the draft: it also demands a gender.
    resolver: zodResolver(schema) as Resolver<Draft, unknown, ManualApplicationValues>,
    defaultValues: emptyDraft,
  })
  const { errors } = form.formState
  const [firstName, lastName, gender, hasAccommodation, statuses] = useWatch({
    control: form.control,
    name: ["firstName", "lastName", "gender", "individualAccommodation", "statuses"],
  })
  const [step, setStep] = useState<"FORM" | "CAPACITY" | "CREATED">("FORM")
  const [isOverCapacityConfirmed, setIsOverCapacityConfirmed] = useState(false)
  const [payload, setPayload] = useState<ManualApplicationInput | null>(null)
  const [created, setCreated] = useState<{ id: string; name: string } | null>(null)
  const mutation = useMutation({
    mutationFn: (input: ManualApplicationInput) => createManualApplication(eventId, input),
    onSuccess: (saved, input) => {
      setCreated({ id: saved.applicationId, name: `${input.firstName} ${input.lastName}` })
      setStep("CREATED")
      void client.invalidateQueries({ queryKey: overviewKeys.all() })
      void client.invalidateQueries({ queryKey: eventKeys.detail(eventId) })
    },
    onError: (error) => {
      if ((error as { code?: string }).code === "CAPACITY_EXCEEDED") {
        setStep("CAPACITY")
        setIsOverCapacityConfirmed(false)
        void occupancy.refetch()
      }
    },
  })
  const savedTerms = useQuery({
    ...termStatusesQueryOptions(created?.id ?? ""),
    enabled: created !== null,
  })

  if (created && savedTerms.isPending) return <LoadingState />
  if (created && savedTerms.isError) {
    return (
      <ErrorState
        title={t("termStatus.errorTitle")}
        error={savedTerms.error}
        onRetry={() => void savedTerms.refetch()}
      />
    )
  }

  if (!created && occupancy.isPending) return <LoadingState />
  if (!created && occupancy.isError) {
    return (
      <ErrorState
        title={t("manual.title")}
        error={occupancy.error}
        onRetry={() => {
          void occupancy.refetch()
        }}
      />
    )
  }

  const capacityStatuses =
    step === "CAPACITY" && payload
      ? Object.fromEntries(payload.terms.map(({ termId, status }) => [termId, status]))
      : statuses
  const capacityGender = step === "CAPACITY" && payload ? payload.gender : gender
  const overCapacity = terms.filter((term) => {
    if (capacityStatuses[term.id] !== "CONFIRMED") return false
    const row = occupancy.data?.terms.find((item) => item.id === term.id)
    if (!row || !capacityGender) return false
    return (row.byGender?.[capacityGender].free ?? row.free) < 1
  })
  const warnedTerms =
    overCapacity.length > 0
      ? overCapacity
      : terms.filter((term) => capacityStatuses[term.id] === "CONFIRMED")

  const submit = form.handleSubmit((values) => {
    const input: ManualApplicationInput = {
      firstName: values.firstName,
      lastName: values.lastName,
      ...(values.pronouns ? { pronouns: values.pronouns } : {}),
      birthDate: values.birthDate,
      gender: values.gender,
      email: values.email,
      phone: normalizePhone(values.phone),
      consent: true,
      // The note belongs to the request: without it none is sent.
      ...(values.individualAccommodation
        ? {
            individualAccommodation: true,
            accommodationRequest: values.accommodationRequest.trim() || null,
          }
        : {}),
      terms: terms.flatMap((term) => {
        const status = values.statuses[term.id]
        return status ? [{ termId: term.id, status }] : []
      }),
    }
    setPayload(input)
    if (overCapacity.length > 0) {
      setStep("CAPACITY")
      setIsOverCapacityConfirmed(false)
    } else {
      mutation.mutate(input)
    }
  })

  // The record of statuses is one field; its error is the record's own, not one of a term.
  const termsError = (errors.statuses as FieldError | undefined)?.message
  const fieldA11y = (name: keyof Draft, errorId: string = name) => ({
    "aria-invalid": errors[name] ? true : undefined,
    "aria-describedby": errors[name]
      ? `manual-${errorId.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}-error`
      : undefined,
  })
  const summaryTerms = terms.flatMap((term) => {
    const status = statuses[term.id]
    return status ? [{ term, status }] : []
  })
  const summaryTotal = summaryTerms.reduce(
    (sum, { term, status }) => sum + (status === "CONFIRMED" ? term.priceCzk : 0),
    0,
  )

  return (
    <div className="flex flex-col gap-6">
      <Seo title={step === "CREATED" ? t("manual.created") : t("manual.title")} />
      {step === "CREATED" && created && savedTerms.data ? (
        <>
          <h2 className="text-2xl font-bold tracking-tight">{t("manual.created")}</h2>
          <Card className="gap-4 p-4 md:p-6">
            <h3 className="text-2xl font-bold tracking-tight">{created.name}</h3>
            {savedTerms.data.map((term) => (
              <p key={term.termId}>
                {termTitle(term)} ·{" "}
                {term.status === "CONFIRMED"
                  ? t("manual.statusConfirmed")
                  : term.status === "WAITLISTED"
                    ? t("manual.statusWaitlisted")
                    : t(`termStatus.state.${term.status}`)}{" "}
                ·{" "}
                {term.status === "CONFIRMED" ? (
                  <TermPrice amountCzk={term.priceCzk} />
                ) : (
                  t("manual.noPayment")
                )}
              </p>
            ))}
            <p>{t("manual.history", { name: organizerName })}</p>
            <p>{t("manual.emailSent")}</p>
            <Button
              asChild
              variant="outline"
              size="lg"
              className="max-w-full self-start whitespace-normal"
            >
              <Link
                to={ROUTES.organizer.application}
                params={{ eventId, applicationId: created.id }}
              >
                {t("manual.openDetail")}
              </Link>
            </Button>
          </Card>
        </>
      ) : step === "CAPACITY" ? (
        <>
          <h2 className="text-2xl font-bold tracking-tight">{t("manual.overCapacity")}</h2>
          {warnedTerms.map((term) => {
            const row = occupancy.data?.terms.find((item) => item.id === term.id)
            const figures = capacityGender && row ? (row.byGender?.[capacityGender] ?? row) : null
            return (
              <Alert
                key={term.id}
                variant="destructive"
              >
                <AlertTitle className="line-clamp-none">
                  {t("manual.overCapacityTitle", { term: termTitle(term) })}
                </AlertTitle>
                {figures ? (
                  <AlertDescription>
                    {t("manual.overCapacityDescription", {
                      before: figures.confirmed,
                      capacity: figures.capacity,
                      after: figures.confirmed + 1,
                    })}
                  </AlertDescription>
                ) : null}
              </Alert>
            )
          })}
          <div className="flex items-center gap-3">
            <Checkbox
              id="confirm-over-capacity"
              disabled={mutation.isPending || occupancy.isFetching}
              checked={isOverCapacityConfirmed}
              onCheckedChange={(checked) => setIsOverCapacityConfirmed(checked === true)}
            />
            <Label htmlFor="confirm-over-capacity">{t("manual.confirmOverCapacity")}</Label>
          </div>
          {mutation.isError &&
          (mutation.error as { code?: string }).code !== "CAPACITY_EXCEEDED" ? (
            <Alert variant="destructive">
              <AlertDescription>{mutation.error.message}</AlertDescription>
            </Alert>
          ) : null}
          <PendingButton
            isPending={mutation.isPending}
            size="lg"
            disabled={
              !isOverCapacityConfirmed || mutation.isPending || occupancy.isFetching || !payload
            }
            onClick={() => payload && mutation.mutate({ ...payload, confirmOverCapacity: true })}
          >
            {t("manual.create")}
          </PendingButton>
          <Button
            variant="ghost"
            size="lg"
            disabled={mutation.isPending}
            onClick={() => {
              form.setValue(
                "statuses",
                Object.fromEntries(
                  Object.entries(form.getValues("statuses")).map(([id, status]) => [
                    id,
                    warnedTerms.some((term) => term.id === id) ? "WAITLISTED" : status,
                  ]),
                ),
              )
              setStep("FORM")
            }}
          >
            {t("manual.returnToWaitlist")}
          </Button>
        </>
      ) : (
        <>
          <h2 className="text-2xl font-bold tracking-tight">{t("manual.title")}</h2>
          <p>{eventName}</p>
          <form
            onSubmit={(formEvent) => {
              if (mutation.isPending) formEvent.preventDefault()
              else void submit(formEvent)
            }}
            className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start"
            noValidate
          >
            <div className="flex min-w-0 flex-col gap-6">
              <Card className="gap-4 p-4 md:p-6">
                <h3 className="text-2xl font-bold tracking-tight">{t("manual.participant")}</h3>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div
                    data-slot="form-item"
                    className="space-y-2"
                  >
                    <Label htmlFor="manual-first-name">{t("manual.firstName")}</Label>
                    <Input
                      id="manual-first-name"
                      maxLength={MAX_NAME_LENGTH}
                      {...fieldA11y("firstName")}
                      {...form.register("firstName")}
                    />
                    <FieldError
                      id="manual-first-name-error"
                      message={errors.firstName?.message}
                    />
                  </div>
                  <div
                    data-slot="form-item"
                    className="space-y-2"
                  >
                    <Label htmlFor="manual-last-name">{t("manual.lastName")}</Label>
                    <Input
                      id="manual-last-name"
                      maxLength={MAX_NAME_LENGTH}
                      {...fieldA11y("lastName")}
                      {...form.register("lastName")}
                    />
                    <FieldError
                      id="manual-last-name-error"
                      message={errors.lastName?.message}
                    />
                  </div>
                  <div
                    data-slot="form-item"
                    className="space-y-2"
                  >
                    <Label htmlFor="manual-pronouns">{t("participant.pronouns")}</Label>
                    <Input
                      id="manual-pronouns"
                      maxLength={MAX_PRONOUNS_LENGTH}
                      {...form.register("pronouns")}
                    />
                  </div>
                  <div
                    data-slot="form-item"
                    className="space-y-2"
                  >
                    <Label htmlFor="manual-birth-date">{t("manual.birthDate")}</Label>
                    <Controller
                      control={form.control}
                      name="birthDate"
                      render={({ field }) => (
                        <DateField
                          id="manual-birth-date"
                          min={EARLIEST_BIRTH_DATE}
                          max={latestBirthDate()}
                          {...fieldA11y("birthDate")}
                          {...field}
                        />
                      )}
                    />
                    <FieldError
                      id="manual-birth-date-error"
                      message={errors.birthDate?.message}
                    />
                  </div>
                  <div
                    data-slot="form-item"
                    className="space-y-2"
                  >
                    <Label htmlFor="manual-gender">{t("manual.gender")}</Label>
                    <Controller
                      control={form.control}
                      name="gender"
                      render={({ field }) => (
                        <Select
                          value={field.value ?? ""}
                          onValueChange={field.onChange}
                        >
                          <SelectTrigger
                            id="manual-gender"
                            ref={field.ref}
                            className="w-full"
                            onBlur={field.onBlur}
                            {...fieldA11y("gender")}
                          >
                            <SelectValue placeholder={t("manual.chooseGender")} />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="FEMALE">{t("manual.genderFemale")}</SelectItem>
                            <SelectItem value="MALE">{t("manual.genderMale")}</SelectItem>
                          </SelectContent>
                        </Select>
                      )}
                    />
                    <FieldError
                      id="manual-gender-error"
                      message={errors.gender?.message}
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <div className="flex items-center gap-3">
                    <Controller
                      control={form.control}
                      name="individualAccommodation"
                      render={({ field }) => (
                        <Checkbox
                          id="manual-individual-accommodation"
                          ref={field.ref}
                          checked={field.value}
                          onCheckedChange={(checked) => field.onChange(checked === true)}
                          onBlur={field.onBlur}
                        />
                      )}
                    />
                    <Label htmlFor="manual-individual-accommodation">
                      {t("manual.individualAccommodation")}
                    </Label>
                  </div>
                  {hasAccommodation ? (
                    <div
                      data-slot="form-item"
                      className="space-y-2"
                    >
                      <Label htmlFor="manual-accommodation-note">
                        {t("manual.accommodationNote")}
                      </Label>
                      <Textarea
                        id="manual-accommodation-note"
                        className="min-h-32"
                        {...fieldA11y("accommodationRequest")}
                        {...form.register("accommodationRequest")}
                      />
                      <FieldError
                        id="manual-accommodation-request-error"
                        message={errors.accommodationRequest?.message}
                      />
                    </div>
                  ) : null}
                </div>
                <div
                  data-slot="form-item"
                  className="space-y-2 sm:max-w-80"
                >
                  <Label htmlFor="manual-phone">{t("manual.phone")}</Label>
                  <Input
                    id="manual-phone"
                    type="tel"
                    maxLength={MAX_PHONE_INPUT_LENGTH}
                    {...fieldA11y("phone")}
                    {...form.register("phone")}
                  />
                  <FieldError
                    id="manual-phone-error"
                    message={errors.phone?.message}
                  />
                </div>
              </Card>
              <Card className="gap-4 p-4 md:p-6">
                <h3 className="text-2xl font-bold tracking-tight">{t("manual.terms")}</h3>
                <p className="text-muted-foreground">{t("manual.termsHint")}</p>
                <Controller
                  control={form.control}
                  name="statuses"
                  render={({ field }) => (
                    <>
                      {terms.map((term, index) => (
                        <div
                          key={term.id}
                          data-slot="form-item"
                          className="space-y-2"
                        >
                          <Label htmlFor={`manual-term-${term.id}`}>
                            {termTitle(term)} ·{" "}
                            {formatDateRange(term.startsOn, term.endsOn, { shouldShowYear: true })}{" "}
                            · <TermPrice amountCzk={term.priceCzk} />
                          </Label>
                          <Select
                            value={field.value[term.id] ?? "UNSELECTED"}
                            onValueChange={(value) =>
                              field.onChange({
                                ...field.value,
                                [term.id]: value === "UNSELECTED" ? undefined : (value as Status),
                              })
                            }
                          >
                            <SelectTrigger
                              id={`manual-term-${term.id}`}
                              className="w-full"
                              {...(index === 0
                                ? { ref: field.ref, ...fieldA11y("statuses", "terms") }
                                : {})}
                            >
                              <SelectValue placeholder={t("manual.chooseStatus")} />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="UNSELECTED">
                                {t("manual.termNotSelected")}
                              </SelectItem>
                              <SelectItem value="CONFIRMED">
                                {t("manual.statusConfirmed")}
                              </SelectItem>
                              <SelectItem value="WAITLISTED">
                                {t("manual.statusWaitlisted")}
                              </SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                      ))}
                    </>
                  )}
                />
                <FieldError
                  id="manual-terms-error"
                  message={termsError}
                />
              </Card>
              <Card className="gap-4 p-4 md:p-6">
                <h3 className="text-2xl font-bold tracking-tight">{t("manual.applicant")}</h3>
                <div
                  data-slot="form-item"
                  className="space-y-2 sm:max-w-120"
                >
                  <Label htmlFor="manual-email">{t("manual.email")}</Label>
                  <Input
                    id="manual-email"
                    type="email"
                    {...fieldA11y("email")}
                    {...form.register("email")}
                  />
                  <FieldError
                    id="manual-email-error"
                    message={errors.email?.message}
                  />
                </div>
                <div
                  data-slot="form-item"
                  className="space-y-2"
                >
                  <div className="flex items-center gap-3">
                    <Controller
                      control={form.control}
                      name="consent"
                      render={({ field }) => (
                        <Checkbox
                          id="manual-consent"
                          ref={field.ref}
                          checked={field.value}
                          onCheckedChange={(checked) => field.onChange(checked === true)}
                          onBlur={field.onBlur}
                          {...fieldA11y("consent")}
                        />
                      )}
                    />
                    <Label htmlFor="manual-consent">{t("manual.consent")}</Label>
                  </div>
                  <FieldError
                    id="manual-consent-error"
                    message={errors.consent?.message}
                  />
                </div>
              </Card>
            </div>
            <Card className="gap-4 p-4 md:p-6 lg:sticky lg:top-20">
              <h3 className="text-2xl font-bold tracking-tight">{t("manual.summary")}</h3>
              <p>
                {[
                  `${firstName} ${lastName}`.trim(),
                  t("manual.summaryTerms", { count: summaryTerms.length }),
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
              {summaryTerms.map(({ term, status }) => (
                <div
                  key={term.id}
                  className="flex flex-col gap-2"
                >
                  <span className="text-sm text-muted-foreground">{termTitle(term)}</span>
                  <span>
                    {t(
                      status === "CONFIRMED" ? "manual.statusConfirmed" : "manual.statusWaitlisted",
                    )}{" "}
                    · {formatCzk(status === "CONFIRMED" ? term.priceCzk : 0)}
                  </span>
                </div>
              ))}
              <div className="flex flex-col gap-2">
                <span className="text-sm text-muted-foreground">{t("manual.summaryTotal")}</span>
                <span>{formatCzk(summaryTotal)}</span>
              </div>
              {summaryTerms.some(({ status }) => status === "WAITLISTED") ? (
                <p className="text-muted-foreground">{t("manual.summaryWaitlistNote")}</p>
              ) : null}
              {mutation.isError &&
              (mutation.error as { code?: string }).code !== "CAPACITY_EXCEEDED" ? (
                <Alert variant="destructive">
                  <AlertDescription>{mutation.error.message}</AlertDescription>
                </Alert>
              ) : null}
              <PendingButton
                type="submit"
                size="lg"
                isPending={mutation.isPending}
              >
                {mutation.isPending ? t("state.saving", { ns: "common" }) : t("manual.create")}
              </PendingButton>
              <Button
                asChild
                variant="ghost"
                size="lg"
              >
                <Link
                  to={ROUTES.organizer.eventApplications}
                  params={{ eventId }}
                >
                  {t("manual.cancel")}
                </Link>
              </Button>
            </Card>
          </form>
        </>
      )}
    </div>
  )
}

function FieldError({ id, message }: { id: string; message?: string }) {
  return message ? (
    <p
      id={id}
      role="alert"
      className="text-sm text-field-error"
    >
      {message}
    </p>
  ) : null
}
