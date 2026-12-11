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
import { applicationKeys, participantKeys } from "@/lib/queryKeys"
import { termLine } from "@/lib/term-label"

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
import { TermSwapDialog } from "@/features/event-overview/components/TermSwapDialog"

/**
 * Organizer changes share a preview and mutation. Adding and restoring confirm capacity in place.
 */
// Figma (Design system v2): #869 Přidat termín a obnovit zrušený · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28030-26709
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
    | (Pick<PaymentApplication, "firstName" | "lastName" | "code"> & {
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
  const added = preview.data?.added.find((row) => row.termId === next?.id)
  const shouldConfirmCapacity = added?.fits === false
  const isMissingCapacityConfirmation =
    shouldConfirmCapacity && shouldShowCapacityError && !isOverCapacityConfirmed
  const originalPrice = application?.terms.find((row) => row.termId === term?.termId)?.priceCzk ?? 0

  const close = () => {
    setIsOpen(false)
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
      await Promise.all([
        client.invalidateQueries({ queryKey: overviewKeys.all() }),
        client.invalidateQueries({ queryKey: participantKeys.applications() }),
        client.invalidateQueries({
          queryKey: applicationKeys.transport(applicationId, "organizer"),
        }),
      ])
    },
    onError: async (error) => {
      if (apiErrorCode(error) !== "CAPACITY_EXCEEDED") return
      setIsOverCapacityConfirmed(false)
      await preview.refetch()
    },
  })

  const selectTerm = (id: string) => {
    setNextId(id)
    setIsOverCapacityConfirmed(false)
    setShowCapacityError(false)
    mutation.reset()
  }
  const confirmCapacity = (isChecked: boolean) => {
    setIsOverCapacityConfirmed(isChecked)
    setShowCapacityError(false)
  }
  const submit = () => {
    if (shouldConfirmCapacity && !isOverCapacityConfirmed) {
      setShowCapacityError(true)
    } else {
      mutation.mutate()
    }
  }

  if (candidates.length === 0) return null
  const hasError = mutation.error && apiErrorCode(mutation.error) !== "CAPACITY_EXCEEDED"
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
                onValueChange={selectTerm}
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
                  onCheckedChange={(checked) => confirmCapacity(checked === true)}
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
              onClick={submit}
            >
              {actionLabel}
            </PendingButton>
          </DialogFooter>
        </DialogContent>
      ) : original ? (
        <TermSwapDialog
          description={
            application
              ? `${application.firstName} ${application.lastName} · ${t("payment.applicationCode", { code: application.code })}`
              : actionLabel
          }
          original={original}
          originalPrice={originalPrice}
          candidates={candidates}
          nextId={nextId}
          preview={preview.data}
          hasPreviewError={preview.isError}
          isPending={mutation.isPending}
          isMissingCapacityConfirmation={isMissingCapacityConfirmation}
          isOverCapacityConfirmed={isOverCapacityConfirmed}
          errorMessage={hasError ? mutation.error.message : null}
          onSelect={selectTerm}
          onConfirmCapacity={confirmCapacity}
          onClose={close}
          onSubmit={submit}
        />
      ) : null}
    </Dialog>
  )
}
