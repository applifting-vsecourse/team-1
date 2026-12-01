import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { Link } from "@tanstack/react-router"
import { Ban, MoreHorizontal, Pencil, Plus } from "lucide-react"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { CapacityProgress } from "@/components/atoms/CapacityProgress"
import { EmptyState } from "@/components/molecules/EmptyState"
import { ErrorState } from "@/components/molecules/ErrorState"
import { LoadingState } from "@/components/molecules/LoadingState"
import { SectionActions } from "@/components/molecules/SectionActions"
import { SectionHeader } from "@/components/molecules/SectionHeader"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { formatDateRange } from "@/lib/date"
import { formatTermPrice } from "@/lib/money"
import { notify } from "@/lib/notify"
import { termLine, termName, termTitle } from "@/lib/term-label"
import { cn } from "@/lib/utils"

import { eventQueryOptions } from "@/features/events/api/events"
import { termsQueryOptions, type EventTerm } from "@/features/events/api/terms"
import { CancelTermDialog } from "@/features/events/components/CancelTermDialog"
import { TermFormDialog } from "@/features/events/components/TermFormDialog"

type Dialog =
  { kind: "add" } | { kind: "edit"; term: EventTerm } | { kind: "cancel"; term: EventTerm }

type Change = { kind: "added" | "edited"; term: EventTerm }

/** What the cancellation of a term just did (US-131). */
type CancelResult = { term: EventTerm; cancelledApplications: number }

/**
 * O24 / O24a / O24b / O24c: the terms of an event sorted by date, with add, and edit or
 * cancel in each row's menu; a toast confirms what just happened.
 */
// Figma v2: US-13 · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=15409-10508 (mobile 15409-10575).
export function EventTerms({ eventId }: { eventId: string }) {
  const { t } = useTranslation("events")
  const event = useQuery(eventQueryOptions(eventId))
  const terms = useQuery(termsQueryOptions(eventId))
  const [dialog, setDialog] = useState<Dialog | null>(null)
  const [changedId, setChangedId] = useState<string | null>(null)
  const [cancelResult, setCancelResult] = useState<CancelResult | null>(null)

  const error = event.error ?? terms.error
  if (error) {
    return (
      <ErrorState
        title={t("terms.errorTitle")}
        error={error}
        onRetry={() => {
          void event.refetch()
          void terms.refetch()
        }}
      />
    )
  }
  if (!event.data || !terms.data) return <LoadingState />

  const active = terms.data.filter((term) => !term.cancelledAt)
  const cancelled = terms.data.filter((term) => term.cancelledAt)
  const eventName = event.data.name
  const close = () => setDialog(null)
  const finish = ({ kind, term }: Change) => {
    notify.success(t(`terms.notice.${kind}`, { name: termTitle(term) }))
    setChangedId(term.id)
    setCancelResult(null)
    close()
  }
  const finishCancel = (result: CancelResult) => {
    setChangedId(null)
    setCancelResult(result)
    close()
  }

  return (
    <div className="flex flex-col gap-6">
      <SectionHeader
        isTitleHidden
        title={t("terms.title")}
      />
      <SectionActions
        primary={
          <Button
            size="lg"
            onClick={() => setDialog({ kind: "add" })}
          >
            <Plus aria-hidden />
            {t("terms.add")}
          </Button>
        }
      />
      {cancelResult ? (
        <CancelledResult
          eventId={eventId}
          result={cancelResult}
        />
      ) : null}
      <Card className="grid grid-cols-1 items-center gap-4 p-4 md:p-6">
        <h3 className="text-lg font-semibold tracking-tight">{t("terms.listTitle")}</h3>
        <p className="col-span-full text-sm text-muted-foreground">{t("terms.listHelper")}</p>
        {active.length === 0 ? (
          <div className="col-span-full">
            <EmptyState message={t("terms.empty")} />
          </div>
        ) : (
          <ul className="col-span-full">
            {active.map((term) => (
              // The term just added or edited keeps the selected surface, as in O24a / O24b.
              <li
                key={term.id}
                className={cn("border-t px-2 py-3", term.id === changedId && "bg-accent/60")}
              >
                <TermRow
                  term={term}
                  onEdit={() => setDialog({ kind: "edit", term })}
                  onCancel={() => setDialog({ kind: "cancel", term })}
                />
              </li>
            ))}
          </ul>
        )}
      </Card>
      {cancelled.length > 0 ? (
        <section className="flex flex-col gap-3 rounded-lg border border-border-strong bg-muted p-6 nested:border-border">
          <h3 className="text-lg font-semibold tracking-tight">
            {t("terms.cancelledTitle", { count: cancelled.length })}
          </h3>
          <ul className="flex flex-col gap-1 text-base">
            {cancelled.map((term) => (
              <li key={term.id}>
                {t("terms.cancelledRow", {
                  term: termLine(term),
                })}
              </li>
            ))}
          </ul>
          <p className="text-sm text-muted-foreground">{t("terms.cancelledHelper")}</p>
        </section>
      ) : null}

      {dialog?.kind === "add" || dialog?.kind === "edit" ? (
        <TermFormDialog
          eventId={eventId}
          eventName={eventName}
          term={dialog.kind === "edit" ? dialog.term : null}
          onClose={close}
          onSaved={(kind, saved) => finish({ kind, term: saved })}
          onCancelTerm={(term) => setDialog({ kind: "cancel", term })}
        />
      ) : null}
      {dialog?.kind === "cancel" ? (
        <CancelTermDialog
          eventId={eventId}
          eventName={eventName}
          term={dialog.term}
          onClose={close}
          onCancelled={(term, cancelledApplications) =>
            finishCancel({ term, cancelledApplications })
          }
        />
      ) : null}
    </div>
  )
}

function TermRow({
  term,
  onEdit,
  onCancel,
}: {
  term: EventTerm
  onEdit: () => void
  onCancel: () => void
}) {
  const { t } = useTranslation("events")

  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
      <div className="flex min-w-0 flex-col gap-2">
        <span className="text-sm/5 text-muted-foreground tabular-nums">
          {formatDateRange(term.startsOn, term.endsOn, { shouldShowYear: true })}
        </span>
        <span className="sr-only"> · </span>
        <span className="text-base/6">
          {termName(term) ? (
            <>
              <span className="block md:inline">{termName(term)}</span>
              <span
                aria-hidden
                className="hidden md:inline"
              >
                {" "}
                ·{" "}
              </span>
            </>
          ) : null}
          <span className="md:hidden">{t("terms.priceLabel")} </span>
          {formatTermPrice(term.priceCzk)}
        </span>
      </div>
      <TermOccupancy term={term} />
      <div className="col-start-2 row-start-1 flex items-center md:col-start-3">
        <Button
          variant="ghost"
          size="icon-lg"
          aria-label={t("terms.edit") + " · " + termTitle(term)}
          onClick={onEdit}
        >
          <Pencil aria-hidden />
        </Button>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon-lg"
              aria-label={t("terms.actions", { name: termTitle(term) })}
            >
              <MoreHorizontal />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem
              variant="destructive"
              onSelect={onCancel}
            >
              <Ban />
              {t("terms.cancel")}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  )
}

/** Confirmed of the event's beds, with a bar as on the event cards; a dash until there are rooms. */
function TermOccupancy({ term }: { term: EventTerm }) {
  const { t } = useTranslation("events")
  const label =
    term.capacity > 0
      ? t("terms.occupancy", { confirmed: term.confirmedCount, capacity: term.capacity })
      : t("list.noCapacity")

  return (
    <div className="col-span-2 flex w-full flex-col items-start gap-1 md:col-span-1 md:col-start-2 md:row-start-1">
      <span
        className={cn(
          "shrink-0 text-sm font-medium tabular-nums",
          term.confirmedCount > term.capacity && "text-destructive",
        )}
      >
        {label}
      </span>
      {term.capacity > 0 ? (
        <CapacityProgress
          confirmed={term.confirmedCount}
          capacity={term.capacity}
          label={label}
          className="h-1 w-full"
        />
      ) : null}
    </div>
  )
}

/** US-131: what the cancellation did, and the way to the payments the organizer refunds by hand. */
// Figma (Design system v2): US-131 Termín byl zrušen · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=22437-88251 (mobile 22437-88328)
function CancelledResult({ eventId, result }: { eventId: string; result: CancelResult }) {
  const { t } = useTranslation("events")
  return (
    <section
      role="status"
      className="flex flex-col items-start gap-3 rounded-lg border border-border-strong bg-card p-4 nested:border-border"
    >
      <h3 className="text-2xl font-bold tracking-tight">{t("terms.cancelledResult.title")}</h3>
      <p className="text-lg font-semibold tracking-tight">{termLine(result.term)}</p>
      <p>{t("terms.cancelledResult.applications", { count: result.cancelledApplications })}</p>
      <p>{t("terms.cancelledResult.emails")}</p>
      <p className="text-sm text-muted-foreground">{t("terms.cancelledResult.unchanged")}</p>
      <p className="text-sm text-muted-foreground">{t("terms.cancelledResult.refunds")}</p>
      <Button
        asChild
        variant="outline"
        size="lg"
      >
        <Link
          to={ROUTES.organizer.eventPayments}
          params={{ eventId }}
        >
          {t("terms.cancelledResult.payments")}
        </Link>
      </Button>
    </section>
  )
}
