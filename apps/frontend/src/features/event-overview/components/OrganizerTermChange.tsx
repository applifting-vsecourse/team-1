import { useId, useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { ArrowLeftRight, RotateCcw } from "lucide-react"
import { useTranslation } from "react-i18next"

import { MoneyAmount } from "@/components/atoms/MoneyAmount"
import { PendingButton } from "@/components/atoms/PendingButton"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { apiErrorCode } from "@/lib/api-client"
import { notify } from "@/lib/notify"
import { participantKeys } from "@/lib/queryKeys"
import { termLine, termTitle } from "@/lib/term-label"
import { cn } from "@/lib/utils"

import type { PaymentApplication, PaymentTerm } from "@/features/event-overview/api/payments"
import { overviewKeys } from "@/features/event-overview/api/queryKeys"
import {
  changeTerms,
  termChangeOptionsQueryOptions,
  termChangePreviewQueryOptions,
} from "@/features/event-overview/api/termChange"
import { type TermStatusDetail } from "@/features/event-overview/api/termStatus"
import { ImpactFigure } from "@/features/event-overview/components/ImpactFigure"
import { TermActionButton } from "@/features/event-overview/components/TermActionButton"

/**
 * Organizer changes share a preview and mutation. Adding and restoring confirm capacity in place.
 */
// Figma (Design system v2): #869 Přidat termín a obnovit zrušený · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28030-26709
// Figma (Design system v2): #33 Změna termínu organizátorem · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=20484-40880 (mobile: 20484-41073)
export function OrganizerTermChange({
  applicationId,
  application,
  term,
  existingTermIds = [],
  triggerClassName,
  isIconTrigger = false,
}: {
  applicationId: string
  application:
    | (Pick<PaymentApplication, "firstName" | "lastName" | "eventName"> & {
        terms: Pick<PaymentTerm, "termId" | "priceCzk">[]
      })
    | undefined
  /** A current term to swap, a cancelled term to restore, or null to add a new term. */
  term: TermStatusDetail | null
  existingTermIds?: string[]
  triggerClassName?: string
  isIconTrigger?: boolean
}) {
  const { t } = useTranslation("eventOverview")
  const client = useQueryClient()
  const options = useQuery(termChangeOptionsQueryOptions(applicationId))
  const isRestore = term?.status === "CANCELLED"
  const isAddOnly = !term || isRestore
  const action = isRestore ? "restore" : "add"
  const actionLabel = t(isAddOnly ? `termChange.${action}.label` : "termChange.trigger")
  const [isOpen, setIsOpen] = useState(false)
  const [nextId, setNextId] = useState("")
  const [isFullStep, setIsFullStep] = useState(false)
  const [isOverCapacityConfirmed, setIsOverCapacityConfirmed] = useState(false)
  const [shouldShowCapacityError, setShowCapacityError] = useState(false)
  const selectId = useId()
  const capacityId = useId()
  const capacityErrorId = useId()

  const current = options.data?.filter((row) => row.selected) ?? []
  const candidates =
    options.data?.filter((row) => {
      if (row.selected) return false
      if (!isAddOnly) return true
      return row.canAdd && (isRestore ? row.id === term.termId : !existingTermIds.includes(row.id))
    }) ?? []
  const original = isAddOnly ? null : term
  const next = candidates.find((row) => row.id === (isRestore ? term.termId : nextId))
  const keptIds = isAddOnly
    ? []
    : current.filter((row) => row.id !== term?.termId).map((row) => row.id)
  const termIds = next ? [...keptIds, next.id] : []
  const preview = useQuery({
    ...termChangePreviewQueryOptions(applicationId, termIds, isAddOnly),
    enabled: isOpen && termIds.length > 0,
  })
  const added = preview.data?.added[0]
  const shouldConfirmCapacity = added?.fits === false
  const isMissingCapacityConfirmation =
    shouldConfirmCapacity && shouldShowCapacityError && !isOverCapacityConfirmed
  const removed = preview.data?.removed[0]
  const originalPrice = application?.terms.find((row) => row.termId === term?.termId)?.priceCzk ?? 0

  const close = () => {
    setIsOpen(false)
    setIsFullStep(false)
    setIsOverCapacityConfirmed(false)
    setShowCapacityError(false)
  }
  const mutation = useMutation({
    mutationFn: () => changeTerms(applicationId, termIds, isOverCapacityConfirmed, isAddOnly),
    onSuccess: async () => {
      close()
      setNextId("")
      if (isAddOnly) {
        notify.success(t(`termChange.${action}.done`))
      } else {
        notify.success(t("termChange.done.title"), t("termChange.done.description"))
      }
      await client.invalidateQueries({ queryKey: overviewKeys.all() })
      await client.invalidateQueries({ queryKey: participantKeys.applications() })
    },
    onError: async (error) => {
      if (apiErrorCode(error) !== "CAPACITY_EXCEEDED") return
      if (isAddOnly) {
        setIsOverCapacityConfirmed(false)
        await preview.refetch()
      } else {
        setIsFullStep(true)
      }
    },
  })

  if (candidates.length === 0) return null
  const hasError = mutation.error && apiErrorCode(mutation.error) !== "CAPACITY_EXCEEDED"
  const subject = application ? (
    <div className="flex flex-col gap-1">
      <span className="text-lg font-semibold text-foreground">
        {application.firstName} {application.lastName}
      </span>
      <span className="text-sm text-muted-foreground">{application.eventName}</span>
    </div>
  ) : null
  const errorMessage = hasError ? (
    <p
      role="alert"
      className="text-sm text-destructive"
    >
      {mutation.error.message}
    </p>
  ) : null

  return (
    <Dialog
      open={isOpen}
      onOpenChange={(isNowOpen) => {
        if (isNowOpen) {
          mutation.reset()
          setNextId("")
          setIsOpen(true)
        } else if (!mutation.isPending) {
          close()
        }
      }}
    >
      <DialogTrigger asChild>
        {isIconTrigger ? (
          <TermActionButton label={actionLabel}>
            {isRestore ? <RotateCcw aria-hidden /> : <ArrowLeftRight aria-hidden />}
          </TermActionButton>
        ) : (
          <Button
            variant={isAddOnly ? "outline" : "ghost"}
            size="lg"
            className={triggerClassName}
          >
            {actionLabel}
          </Button>
        )}
      </DialogTrigger>
      {isAddOnly ? (
        <DialogContent
          className="sm:max-w-130 [&>[data-slot=dialog-close]]:top-6 [&>[data-slot=dialog-close]]:text-muted-foreground"
          closeButtonDisabled={mutation.isPending}
        >
          <DialogHeader className="min-h-control justify-center">
            <DialogTitle>{actionLabel}</DialogTitle>
          </DialogHeader>
          <DialogDescription className="flex flex-col gap-1">
            {application ? (
              <span className="font-semibold">
                {application.firstName} {application.lastName}
              </span>
            ) : null}
            {isRestore ? (
              <span className="text-sm text-muted-foreground">{termLine(term)}</span>
            ) : null}
          </DialogDescription>
          {!isRestore ? (
            <div className="flex flex-col gap-2">
              <Label htmlFor={selectId}>{t("termChange.add.term")}</Label>
              <Select
                value={nextId}
                required
                disabled={mutation.isPending}
                onValueChange={(id) => {
                  setNextId(id)
                  setIsOverCapacityConfirmed(false)
                  setShowCapacityError(false)
                  mutation.reset()
                }}
              >
                <SelectTrigger id={selectId}>
                  <SelectValue placeholder={t("termChange.pick")} />
                </SelectTrigger>
                <SelectContent>
                  {candidates.map((candidate) => (
                    <SelectItem
                      key={candidate.id}
                      value={candidate.id}
                    >
                      {termLine(candidate)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          ) : null}
          {preview.error ? (
            <p
              role="alert"
              className="text-sm text-field-error"
            >
              {t("termChange.impact.errorTitle")}
            </p>
          ) : null}
          {preview.data && added ? (
            <section className="flex flex-col gap-2 text-sm">
              <h3 className="font-medium">{t("termChange.impact.title")}</h3>
              <dl className="flex flex-col gap-2 [&_dd]:text-sm [&_dd]:whitespace-normal [&>div]:flex-row [&>div]:justify-between">
                <ImpactFigure label={t("termChange.impact.price")}>
                  <MoneyAmount amountCzk={added.priceCzk} />
                </ImpactFigure>
                <ImpactFigure label={t("termChange.impact.paid")}>
                  <MoneyAmount amountCzk={added.paidCzk} />
                </ImpactFigure>
                <ImpactFigure label={t("termChange.impact.toPay")}>
                  <MoneyAmount amountCzk={added.toPayCzk} />
                </ImpactFigure>
                <ImpactFigure label={t(`termChange.impact.freeBeds.${preview.data.gender}`)}>
                  {Math.max(0, added.genderFree)} / {added.genderCapacity}
                </ImpactFigure>
              </dl>
            </section>
          ) : null}
          {shouldConfirmCapacity && added ? (
            <>
              <Alert
                variant="warning"
                className="px-4 py-3"
              >
                <AlertTitle className="font-semibold">
                  {t("termStatus.overCapacityTitle")}
                </AlertTitle>
                <AlertDescription className="text-foreground">
                  {t("termChange.full.occupancy", {
                    occupied: added.genderCapacity - added.genderFree,
                    capacity: added.genderCapacity,
                    next: added.genderCapacity - added.genderFree + 1,
                  })}
                </AlertDescription>
              </Alert>
              <div className="flex items-center gap-3 py-2">
                <Checkbox
                  id={capacityId}
                  checked={isOverCapacityConfirmed}
                  disabled={mutation.isPending}
                  aria-invalid={isMissingCapacityConfirmation || undefined}
                  aria-describedby={isMissingCapacityConfirmation ? capacityErrorId : undefined}
                  onCheckedChange={(checked) => {
                    setIsOverCapacityConfirmed(checked === true)
                    setShowCapacityError(false)
                  }}
                />
                <Label
                  htmlFor={capacityId}
                  className="text-base font-normal"
                >
                  {t("termStatus.capacityConsent")}
                </Label>
              </div>
              {isMissingCapacityConfirmation ? (
                <p
                  id={capacityErrorId}
                  role="alert"
                  className="text-sm text-field-error"
                >
                  {t(`termChange.${action}.capacityError`)}
                </p>
              ) : null}
            </>
          ) : null}
          {errorMessage}
          <DialogFooter className="[&>button[data-size=lg]]:min-h-12">
            <Button
              variant="outline"
              size="lg"
              disabled={mutation.isPending}
              onClick={close}
            >
              {t("termChange.cancel")}
            </Button>
            <PendingButton
              isPending={mutation.isPending}
              size="lg"
              disabled={!added || preview.isError}
              onClick={() => {
                if (shouldConfirmCapacity && !isOverCapacityConfirmed) {
                  setShowCapacityError(true)
                } else {
                  mutation.mutate()
                }
              }}
            >
              {actionLabel}
            </PendingButton>
          </DialogFooter>
        </DialogContent>
      ) : (
        <DialogContent className="flex max-h-[calc(100dvh-2rem)] max-w-full flex-col gap-0 overflow-hidden p-0 sm:max-w-190">
          <div className="flex [scrollbar-width:thin] flex-col gap-6 overflow-y-auto p-6">
            {isFullStep && next && added ? (
              <>
                <DialogHeader>
                  <DialogTitle className="text-2xl">{t("termChange.full.title")}</DialogTitle>
                  <DialogDescription className="sr-only">
                    {t("termChange.full.alertTitle")}
                  </DialogDescription>
                </DialogHeader>
                <Alert variant="destructive">
                  <AlertTitle className="line-clamp-none">
                    {t("termChange.full.alertTitle")}
                  </AlertTitle>
                  <AlertDescription>
                    {t("termChange.full.alertDescription", {
                      term: termTitle(next),
                      occupied: added.genderCapacity - added.genderFree,
                      capacity: added.genderCapacity,
                      next: added.genderCapacity - added.genderFree + 1,
                    })}
                  </AlertDescription>
                </Alert>
                <div className="flex items-center gap-3">
                  <Checkbox
                    id={capacityId}
                    checked={isOverCapacityConfirmed}
                    onCheckedChange={(isChecked) => setIsOverCapacityConfirmed(isChecked === true)}
                  />
                  <Label htmlFor={capacityId}>{t("termChange.full.confirm")}</Label>
                </div>
                {errorMessage}
                <DialogFooter>
                  <Button
                    variant="outline"
                    size="lg"
                    disabled={mutation.isPending}
                    onClick={() => {
                      setIsFullStep(false)
                      setIsOverCapacityConfirmed(false)
                    }}
                  >
                    {t("termChange.full.back")}
                  </Button>
                  <PendingButton
                    isPending={mutation.isPending}
                    size="lg"
                    disabled={!isOverCapacityConfirmed || mutation.isPending}
                    onClick={() => mutation.mutate()}
                  >
                    {t("termChange.full.submit")}
                  </PendingButton>
                </DialogFooter>
              </>
            ) : (
              <>
                <DialogHeader>
                  <DialogTitle className="text-2xl">{actionLabel}</DialogTitle>
                  <DialogDescription className="sr-only">
                    {application
                      ? `${application.firstName} ${application.lastName} · ${application.eventName}`
                      : actionLabel}
                  </DialogDescription>
                </DialogHeader>
                {subject}
                <div className={cn("grid gap-4", original && "sm:grid-cols-2")}>
                  {original ? (
                    <div className="flex flex-col gap-2">
                      <Label>{t("termChange.original")}</Label>
                      <p className="text-sm font-medium">{termLine(original)}</p>
                    </div>
                  ) : null}
                  <div className="flex flex-col gap-2">
                    <Label>{t("termChange.next")}</Label>
                    <Select
                      value={nextId}
                      onValueChange={setNextId}
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder={t("termChange.pick")} />
                      </SelectTrigger>
                      <SelectContent position="popper">
                        {candidates.map((term) => (
                          <SelectItem
                            key={term.id}
                            value={term.id}
                          >
                            {termLine(term)}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                {preview.error ? (
                  <p
                    role="alert"
                    className="text-sm text-destructive"
                  >
                    {t("termChange.impact.errorTitle")}
                  </p>
                ) : null}
                {preview.data && added && next ? (
                  <section className="flex flex-col gap-4">
                    <h3 className="text-lg font-semibold tracking-tight">
                      {t("termChange.impact.title")}
                    </h3>
                    {original && removed ? (
                      <div className="flex flex-col gap-3 border-t pt-4">
                        <p className="font-medium">
                          {t("termChange.original")}
                          <span className="font-normal text-muted-foreground">
                            {" · "}
                            {termTitle(original)}
                          </span>
                        </p>
                        <dl className="grid grid-cols-3 gap-3">
                          <ImpactFigure label={t("termChange.impact.price")}>
                            <MoneyAmount amountCzk={originalPrice} />
                          </ImpactFigure>
                          <ImpactFigure label={t("termChange.impact.paid")}>
                            <MoneyAmount amountCzk={removed.paidCzk} />
                          </ImpactFigure>
                          <ImpactFigure label={t("termChange.impact.overpayment")}>
                            <MoneyAmount amountCzk={removed.overpaymentCzk} />
                          </ImpactFigure>
                        </dl>
                      </div>
                    ) : null}
                    <div className="flex flex-col gap-3 border-t pt-4">
                      {original ? (
                        <p className="font-medium">
                          {t("termChange.next")}
                          <span className="font-normal text-muted-foreground">
                            {" · "}
                            {termTitle(next)}
                          </span>
                        </p>
                      ) : null}
                      <dl className="grid grid-cols-3 gap-3">
                        <ImpactFigure label={t("termChange.impact.price")}>
                          <MoneyAmount amountCzk={added.priceCzk} />
                        </ImpactFigure>
                        <ImpactFigure label={t("termChange.impact.paid")}>
                          <MoneyAmount amountCzk={added.paidCzk} />
                        </ImpactFigure>
                        <ImpactFigure label={t("termChange.impact.toPay")}>
                          <MoneyAmount amountCzk={added.toPayCzk} />
                        </ImpactFigure>
                      </dl>
                      <dl className="grid grid-cols-3 gap-3">
                        <ImpactFigure label={t(`termChange.impact.places.${preview.data.gender}`)}>
                          <span className={cn(!added.fits && "text-destructive")}>
                            {t("termChange.impact.placesValue", {
                              free: Math.max(0, added.genderFree),
                              capacity: added.genderCapacity,
                            })}
                          </span>
                        </ImpactFigure>
                      </dl>
                    </div>
                    {original ? (
                      <p className="border-t pt-4 text-sm text-muted-foreground">
                        {t("termChange.impact.noTransfer")}
                      </p>
                    ) : null}
                  </section>
                ) : null}
                {errorMessage}
                <DialogFooter>
                  <Button
                    variant="outline"
                    size="lg"
                    disabled={mutation.isPending}
                    onClick={close}
                  >
                    {t("termChange.cancel")}
                  </Button>
                  <PendingButton
                    isPending={mutation.isPending}
                    size="lg"
                    disabled={!added || Boolean(preview.error) || mutation.isPending}
                    onClick={() =>
                      added?.fits === false ? setIsFullStep(true) : mutation.mutate()
                    }
                  >
                    {t("termChange.submit")}
                  </PendingButton>
                </DialogFooter>
              </>
            )}
          </div>
        </DialogContent>
      )}
    </Dialog>
  )
}
