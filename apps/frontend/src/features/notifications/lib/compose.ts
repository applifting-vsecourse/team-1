import type { TFunction } from "i18next"

import type { Language } from "@/i18n"
import { formatDate, formatDateRange, formatDateTime, formatTime } from "@/lib/date"
import { formatCzk } from "@/lib/money"

import type { AppNotification } from "@/features/notifications/api/notifications"

export type NotificationText = {
  /** What happened, in one line. */
  title: string
  /** Whose application. */
  participant: string
  /** Where: `12.–18. 7. 2027 · Letní kemp Lipno 2027`. */
  context: string
  /** The outstanding balance or the departure that distinguishes same-named rides. */
  note?: string
  /** `11. 3. 2027 · 10:32` */
  time: string
  /** What opening it says to a screen reader, when it is not the application. */
  openLabel?: string
}

/**
 * The copy of a notification, composed from its kind and data in the reader's language.
 * Nothing is stored as text, so the notification follows the language switcher.
 */
export function composeNotification(
  notification: AppNotification,
  t: TFunction<"notifications">,
  language: Language,
): NotificationText {
  const { kind, params, createdAt } = notification
  if (kind === "EMAIL_DELIVERY_ISSUE") {
    return {
      title: t("title.EMAIL_DELIVERY_ISSUE", { eventName: params.eventName, count: params.count }),
      participant: "",
      context: "",
      openLabel: t("item.openEmailDeliveryIssues"),
      time: `${formatDate(createdAt, language)} · ${formatTime(createdAt, language)}`,
    }
  }
  const amount = formatCzk(Math.abs(params.amountCzk ?? 0), language)
  const range =
    params.termStartsOn && params.termEndsOn
      ? formatDateRange(params.termStartsOn, params.termEndsOn, {
          shouldShowYear: true,
          language,
        })
      : null
  const termLabel =
    params.termNumber === undefined
      ? params.termName
      : params.termName
        ? t("item.namedTerm", { number: params.termNumber, name: params.termName })
        : t("item.termNumber", { number: params.termNumber })
  const text: NotificationText = {
    title:
      kind === "TRANSPORT_REMOVED"
        ? t("title.TRANSPORT_REMOVED", { name: params.transportName ?? t("item.ownTransport") })
        : t(`title.${kind}`, { amount }),
    participant: params.participantName,
    context: [range, termLabel, params.eventName].filter(Boolean).join(" · "),
    time: `${formatDate(createdAt, language)} · ${formatTime(createdAt, language)}`,
  }

  if (kind === "TRANSPORT_REMOVED") {
    if (params.applicationCode) {
      text.participant = `${params.participantName} (${params.applicationCode})`
    }
    const departure = [
      params.departurePlace,
      params.departureAt && formatDateTime(params.departureAt, language),
    ]
      .filter(Boolean)
      .join(" · ")
    if (departure) text.note = t("note.departure", { departure })
    text.openLabel = t("item.openTransport")
  }
  if (kind === "BOARD_POST_PUBLISHED") {
    // A post has no participant: its title takes that place of the line, then the event.
    text.participant = params.postTitle ?? ""
    text.openLabel = t("item.openPost")
  }
  if (kind.startsWith("PAYMENT_") && params.owedCzk !== undefined) {
    text.note = t("note.owed", { owed: formatCzk(params.owedCzk, language) })
  }
  return text
}
