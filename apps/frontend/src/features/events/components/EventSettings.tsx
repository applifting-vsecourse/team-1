import { useId, useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Info, ListChecks, Lock, TriangleAlert } from "lucide-react"
import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
import { CARD_GRID_WIDE, CardGrid } from "@/components/molecules/CardGrid"
import { ErrorState } from "@/components/molecules/ErrorState"
import { LoadingState } from "@/components/molecules/LoadingState"
import { SectionHeader } from "@/components/molecules/SectionHeader"
import { SettingsCard } from "@/components/molecules/SettingsCard"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { notify } from "@/lib/notify"
import { eventKeys } from "@/lib/queryKeys"
import { cn } from "@/lib/utils"

import {
  evaluationModeSchema,
  eventQueryOptions,
  setEvaluationMode,
  type EvaluationMode,
} from "@/features/events/api/events"
import { CancellationStartForm } from "@/features/events/components/CancellationStartForm"
import { DeleteEventSection } from "@/features/events/components/DeleteEventSection"
import { EventDocuments } from "@/features/events/components/EventDocuments"
import { EventFeeCard } from "@/features/events/components/EventFeeCard"
import { EventModulesCard } from "@/features/events/components/EventModulesCard"
import { PaymentPeriodForm } from "@/features/events/components/PaymentPeriodForm"
import { PaymentReminderForm } from "@/features/events/components/PaymentReminderForm"
import { PublicPageForm } from "@/features/events/components/PublicPageForm"
import { RegistrationSettings } from "@/features/events/components/RegistrationSettings"

const MODES = ["AUTOMATIC", "MANUAL"] as const

/**
 * Settings of an event under the event header: the evaluation mode,
 * editable until the first application arrives and shown locked with the reason afterwards,
 * and the public page content.
 */
// Figma v2: US-101 evaluation settings before opening, desktop and mobile · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=15741-4669 (mobile 15741-4746)
// Locked mode · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=15741-4923 (mobile 15741-5004); after opening 19335-29698
// Figma: Obecné · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28420-105825 (mobile 28421-53595)
// Přihlášky 28420-106193 (mobile 28421-53887), Platby 28420-106561 (mobile 28421-54206), Veřejné údaje 28420-106929 (mobile 28421-54542)
export function EventSettings({
  eventId,
  shouldOpenRegistrationEditor = false,
  shouldShowApplications = false,
}: {
  eventId: string
  shouldOpenRegistrationEditor?: boolean
  shouldShowApplications?: boolean
}) {
  const { t } = useTranslation("events")
  const { data: event, isPending, error, refetch } = useQuery(eventQueryOptions(eventId))

  const [section, setSection] = useState(
    shouldOpenRegistrationEditor || shouldShowApplications ? "applications" : "general",
  )
  if (isPending) return <LoadingState />
  if (error) {
    return (
      <ErrorState
        title={t("overview.errorTitle")}
        error={error}
        onRetry={() => void refetch()}
      />
    )
  }

  const active = section === "payments" && !event.modules.payments ? "general" : section
  return (
    <div className="flex flex-col gap-6">
      <SectionHeader
        isTitleHidden
        title={t("settings.title")}
      />
      <Tabs
        value={active}
        onValueChange={setSection}
        className="gap-6"
      >
        <TabsList
          aria-label={t("settings.title")}
          className="grid w-full grid-cols-2 p-0 sm:flex sm:w-fit"
        >
          <TabsTrigger value="general">{t("settings.general")}</TabsTrigger>
          <TabsTrigger value="applications">{t("settings.applications")}</TabsTrigger>
          {event.modules.payments ? (
            <TabsTrigger value="payments">{t("settings.payments")}</TabsTrigger>
          ) : null}
          <TabsTrigger value="public">{t("settings.public")}</TabsTrigger>
        </TabsList>
        <TabsContent
          forceMount
          hidden={active !== "general"}
          value="general"
          className="data-[state=inactive]:hidden"
        >
          <CardGrid>
            <div className={CARD_GRID_WIDE}>
              <EventModulesCard
                key={event.id + JSON.stringify(event.modules)}
                event={event}
              />
            </div>
            <div className={CARD_GRID_WIDE}>
              <EventFeeCard
                eventId={event.id}
                organizationId={event.organizationId}
              />
            </div>
            {event.modules.documentsLogistics ? (
              <div className={CARD_GRID_WIDE}>
                <EventDocuments eventId={event.id} />
              </div>
            ) : null}
            <div className={CARD_GRID_WIDE}>
              <DeleteEventSection event={event} />
            </div>
          </CardGrid>
        </TabsContent>
        <TabsContent
          forceMount
          hidden={active !== "applications"}
          value="applications"
          className="flex flex-col gap-6 data-[state=inactive]:hidden"
        >
          <RegistrationSettings
            event={event}
            shouldStartInEditor={shouldOpenRegistrationEditor}
          />
          <CardGrid>
            {event.evaluationModeLocked ? (
              <LockedMode mode={event.evaluationMode} />
            ) : (
              <ChooseMode
                eventId={eventId}
                saved={event.evaluationModePending ? null : event.evaluationMode}
              />
            )}
            <div className="flex flex-col gap-6">
              <CancellationStartForm
                key={event.id}
                event={event}
              />
            </div>
          </CardGrid>
        </TabsContent>
        {event.modules.payments ? (
          <TabsContent
            forceMount
            hidden={active !== "payments"}
            value="payments"
            className="data-[state=inactive]:hidden"
          >
            <CardGrid>
              <PaymentPeriodForm
                key={event.id}
                event={event}
              />
              <PaymentReminderForm
                key={event.id}
                event={event}
              />
            </CardGrid>
          </TabsContent>
        ) : null}
        <TabsContent
          forceMount
          hidden={active !== "public"}
          value="public"
          className="data-[state=inactive]:hidden"
        >
          <CardGrid>
            <div className={CARD_GRID_WIDE}>
              <PublicPageForm event={event} />
            </div>
          </CardGrid>
        </TabsContent>
      </Tabs>
    </div>
  )
}

function LockedChoices({ selected }: { selected: EvaluationMode }) {
  const { t } = useTranslation("events")
  const groupId = useId()
  return (
    <RadioGroup
      disabled
      value={selected}
      aria-label={t("evaluationMode.legend")}
      className="grid gap-4"
    >
      {MODES.map((mode) => {
        const id = `${groupId}-${mode}`
        const name = t(mode === "AUTOMATIC" ? "evaluationMode.automatic" : "evaluationMode.manual")
        return (
          <Label
            key={mode}
            htmlFor={id}
            className={cn(
              // Like the step of the new-event wizard: the radio carries the choice, no tinted card (F8).
              "flex-col items-start gap-1 rounded-md border border-input bg-card px-4 py-3",
            )}
          >
            <span className="flex items-center gap-3 py-2">
              <RadioGroupItem
                value={mode}
                id={id}
                aria-labelledby={id + "-label"}
                aria-describedby={id + "-hint"}
              />
              <span id={id + "-label"}>{name}</span>
            </span>
            <span
              id={id + "-hint"}
              className="text-sm font-normal text-muted-foreground"
            >
              {t(
                mode === "AUTOMATIC" ? "evaluationMode.automaticHint" : "evaluationMode.manualHint",
              )}
            </span>
          </Label>
        )
      })}
    </RadioGroup>
  )
}

function LockedMode({ mode }: { mode: EvaluationMode }) {
  const { t } = useTranslation("events")
  return (
    <SettingsCard
      icon={ListChecks}
      title={t("evaluationMode.title")}
      description={t("evaluationMode.description")}
    >
      <div className="flex flex-wrap items-center gap-2">
        <Badge>{t(`evaluationMode.${mode === "AUTOMATIC" ? "automatic" : "manual"}`)}</Badge>
        <Badge variant="secondary">
          <Lock aria-hidden="true" />
          {t("evaluationMode.locked")}
        </Badge>
      </div>
      <LockedChoices selected={mode} />
      <Alert
        role="note"
        className="mt-auto"
      >
        <TriangleAlert aria-hidden />
        <AlertTitle>{t("evaluationMode.lockNotice")}</AlertTitle>
        <AlertDescription>{t("evaluationMode.lockedReason")}</AlertDescription>
      </Alert>
    </SettingsCard>
  )
}

// `saved` is null while the organizer has not chosen the mode yet: nothing is preselected.
function ChooseMode({ eventId, saved }: { eventId: string; saved: EvaluationMode | null }) {
  const { t } = useTranslation("events")
  const queryClient = useQueryClient()
  const [mode, setMode] = useState<EvaluationMode | null>(saved)
  const mutation = useMutation({
    mutationFn: (chosen: EvaluationMode) => setEvaluationMode(eventId, chosen),
    onSuccess: async (updated) => {
      setMode(updated.evaluationMode)
      notify.success(t("evaluationMode.saved"))
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: eventKeys.detail(eventId) }),
        queryClient.invalidateQueries({ queryKey: eventKeys.all() }),
      ])
    },
  })

  return (
    <SettingsCard
      icon={ListChecks}
      title={t("evaluationMode.title")}
      description={t("evaluationMode.description")}
    >
      <form
        className="flex flex-1 flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault()
          if (mode) mutation.mutate(mode)
        }}
      >
        <RadioGroup
          aria-label={t("evaluationMode.legend")}
          value={mode ?? ""}
          onValueChange={(value) => setMode(evaluationModeSchema.parse(value))}
          disabled={mutation.isPending}
          className="grid gap-4"
        >
          {MODES.map((value) => {
            const name = t(`evaluationMode.${value === "AUTOMATIC" ? "automatic" : "manual"}`)
            return (
              <Label
                key={value}
                htmlFor={`evaluation-mode-${value}`}
                className={cn(
                  "cursor-pointer gap-3 rounded-md border border-input bg-card px-4 py-3",
                )}
              >
                <RadioGroupItem
                  id={`evaluation-mode-${value}`}
                  value={value}
                  aria-labelledby={`evaluation-mode-${value}-label`}
                />
                <span id={`evaluation-mode-${value}-label`}>{name}</span>
                {/* A popover, not a tooltip: it opens on tap and on Enter / Space too. */}
                <Popover>
                  <PopoverTrigger asChild>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      aria-label={t("evaluationMode.infoLabel", { mode: name })}
                    >
                      <Info />
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="text-sm">
                    {t(`evaluationMode.${value === "AUTOMATIC" ? "automaticInfo" : "manualInfo"}`)}
                  </PopoverContent>
                </Popover>
              </Label>
            )
          })}
        </RadioGroup>
        <p className="mt-auto text-sm text-muted-foreground">
          {t("evaluationMode.afterOpenLocked")}
        </p>
        {mutation.isError ? (
          <ErrorState
            title={t("evaluationMode.saveFailed")}
            error={mutation.error}
          />
        ) : null}
        <div className="flex flex-col gap-3 sm:flex-row-reverse">
          <PendingButton
            isPending={mutation.isPending}
            type="submit"
            size="lg"
            className="sm:flex-1"
            disabled={mode === null}
          >
            {t("evaluationMode.save")}
          </PendingButton>
          <Button
            type="button"
            variant="ghost"
            size="lg"
            className="sm:flex-1"
            disabled={mutation.isPending}
            onClick={() => {
              setMode(saved)
              mutation.reset()
            }}
          >
            {t("evaluationMode.discard")}
          </Button>
        </div>
      </form>
    </SettingsCard>
  )
}
