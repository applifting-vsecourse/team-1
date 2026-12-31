import type { TFunction } from "i18next"
import { ClipboardList, Clock, CreditCard, RefreshCw, type LucideIcon } from "lucide-react"

import { formatCzk } from "@/lib/money"

import type { Attention } from "@/features/event-overview/api/attention"
import type { ApplicationsSearch } from "@/features/event-overview/lib/applications-search"

/** A card per kind of work, with the filters its count was made with. */
export function attentionCards(data: Attention, t: TFunction<"eventOverview">) {
  return [
    {
      key: "toEvaluate",
      icon: ClipboardList,
      count: data.toEvaluateCount,
      title: t("attention.toEvaluate.title", { count: data.toEvaluateCount }),
      search: { status: "TO_EVALUATE" },
    },
    {
      key: "substitutes",
      icon: Clock,
      count: data.substituteCount,
      title: t("attention.substitutes.title", { count: data.substituteCount }),
      // The waitlist view (tab, order, freed-bed filling) with the free-bed filter, so the
      // list has as many rows as the card counts.
      search: { status: "WAITLISTED", waitlist: "FREE_BED" },
    },
    {
      key: "debt",
      icon: CreditCard,
      count: data.debt.debtorCount,
      title: t("attention.debt.title", { count: data.debt.debtorCount }),
      body: t("attention.debt.body", {
        overdue: data.debt.overdueCount,
        total: formatCzk(data.debt.totalDebtCzk),
      }),
      search: { payment: "DEBT" },
    },
    {
      key: "requests",
      icon: RefreshCw,
      count: data.changeRequestCount,
      title: t("attention.requests.title", { count: data.changeRequestCount }),
      search: { view: "CHANGE_REQUESTS" },
    },
  ] satisfies {
    icon: LucideIcon
    key: string
    count: number
    title: string
    body?: string
    search: ApplicationsSearch
  }[]
}
