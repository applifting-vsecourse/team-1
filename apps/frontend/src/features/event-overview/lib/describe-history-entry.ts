import type { TFunction } from "i18next"

import { formatDate, formatTime } from "@/lib/date"
import { formatCzk } from "@/lib/money"
import { termTitle } from "@/lib/term-label"

import type { HistoryEntry } from "@/features/event-overview/api/applicationHistory"

/** What changed, in the language of the user. */
export function describeHistoryEntry(entry: HistoryEntry, t: TFunction<"eventOverview">): string {
  if (entry.kind === "APPLICATION_CREATED") {
    return t(entry.createdByOrganizer ? "history.createdByOrganizer" : "history.created")
  }
  if (entry.kind === "EDIT") {
    const value = (field: string, text: string | null | undefined): string => {
      if (text === null || text === undefined) return t("history.emptyValue")
      if (field === "birthDate") return formatDate(text)
      if (field === "individualAccommodation") {
        return t(text === "true" ? "history.yes" : "history.no")
      }
      return text
    }
    return t("history.edit", {
      changes: entry.changes
        .map(({ field, from, to }) => {
          if (field === "accommodationRequest") return t("history.noteChanged")
          return t("history.change", {
            field: t(`history.field.${field}`),
            from: value(field, from),
            to: value(field, to),
          })
        })
        .join("; "),
    })
  }
  if (entry.kind === "LOGISTICS") {
    const empty = t("history.emptyValue")
    // The values are tokens, names or instants: the screen says them in the language of the user.
    const wall = (value: string) => `${formatDate(value)} ${formatTime(value)}`
    const value = (text: string | null | undefined): string => {
      if (!text) return empty
      if (text === "@own") return t("history.logistics.own")
      if (text === "NO_WISHES") return t("history.logistics.noWishes")
      if (text === "NO_RESTRICTION") return t("history.logistics.noRestriction")
      if (text === "UNSET") return t("history.logistics.healthUnset")
      if (text === "WRITTEN") return t("history.logistics.written")
      if (entry.field === "stay") {
        const [arrival, departure] = text.split("|")
        return [
          t("history.logistics.arrival", { value: arrival ? wall(arrival) : empty }),
          t("history.logistics.departure", { value: departure ? wall(departure) : empty }),
        ].join(", ")
      }
      return text
    }
    const term =
      entry.startsOn && entry.endsOn
        ? ` (${termTitle({ name: entry.termName ?? null, startsOn: entry.startsOn, endsOn: entry.endsOn })})`
        : ""
    const field = `${t(`history.logistics.field.${entry.field}`)}${term}`
    // The health note is never listed: only that it was written.
    return entry.field === "health"
      ? `${field}: ${value(entry.to)}`
      : t("history.change", { field, from: value(entry.from), to: value(entry.to) })
  }
  if (entry.kind === "STATUS_CHANGE") {
    return t("history.status", {
      term: termTitle({ name: entry.termName, startsOn: entry.startsOn, endsOn: entry.endsOn }),
      from: t(`termStatus.state.${entry.fromStatus}`),
      to: t(`termStatus.state.${entry.toStatus}`),
    })
  }
  if (entry.kind === "CANCELLATION_FEE") {
    const term = termTitle({
      name: entry.termName,
      startsOn: entry.startsOn,
      endsOn: entry.endsOn,
    })
    return t(`history.cancellationFee.${entry.change}`, {
      term,
      amount: formatCzk(entry.amountCzk),
      from: formatCzk(entry.balanceCzk + entry.amountCzk),
      to: formatCzk(entry.balanceCzk),
    })
  }
  const isRefund = entry.amountCzk < 0
  const amount = `${isRefund ? "" : "+"}${formatCzk(entry.amountCzk)}`
  if (entry.kind === "PAYMENT_CANCELLED") {
    return t(isRefund ? "history.refundCancelled" : "history.paymentCancelled", { amount })
  }
  const notes = [
    entry.isCorrection ? t("payment.correctionHistory") : null,
    entry.isCancelled ? t("history.laterCancelled") : null,
  ].filter(Boolean)
  return [t(isRefund ? "history.refund" : "history.payment", { amount }), ...notes].join(" · ")
}
