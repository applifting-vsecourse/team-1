import { todayIsoInAppZone } from "@/lib/date-input"

import type { MyApplication, MyApplicationTerm } from "@/features/participant/api/applications"

export type PaymentTask = {
  /** The summary debt: what the summary symbol pays now. */
  amountCzk: number
  /** The confirmed terms that still owe something. */
  terms: MyApplicationTerm[]
  /** The earliest due date of those terms (ISO datetime), `null` when none is set. */
  deadline: string | null
}

/** What is left to pay on an application, or `null` when nothing is (the to-do cards, Figma F4). */
export function paymentTask(application: MyApplication): PaymentTask | null {
  const details = application.paymentDetails
  if (!details || details.summary.payableCzk <= 0) return null
  const owed = details.terms.filter(({ owedCzk }) => owedCzk > 0)
  return {
    amountCzk: details.summary.payableCzk,
    terms: application.terms.filter(({ termId }) => owed.some((term) => term.termId === termId)),
    deadline:
      owed
        .map(({ paymentDeadline }) => paymentDeadline)
        .filter((deadline) => deadline !== null)
        .sort()[0] ?? null,
  }
}

/** Overdue reminders go first by deadline, then other reminders by the nearest term. */
export function sortedPaymentReminders(applications: MyApplication[], now: Date) {
  const today = todayIsoInAppZone(now)

  const reminders = applications.flatMap((application) => {
    const task = paymentTask(application)
    if (!task) return []

    let nextDate: string | undefined
    let lastEnd: string | undefined
    for (const term of task.terms) {
      if (term.endsOn >= today) {
        const date = term.startsOn < today ? today : term.startsOn
        if (nextDate === undefined || date < nextDate) nextDate = date
      } else if (lastEnd === undefined || term.endsOn > lastEnd) {
        lastEnd = term.endsOn
      }
    }

    const deadline = task.deadline === null ? null : Date.parse(task.deadline)
    const isOverdue = deadline !== null && deadline <= now.getTime()
    return [{ application, task, nextDate, lastEnd, deadline, isOverdue }]
  })
  reminders.sort((a, b) => {
    const byDeadline =
      Number(a.deadline === null) - Number(b.deadline === null) ||
      (a.deadline ?? 0) - (b.deadline ?? 0)

    return (
      Number(b.isOverdue) - Number(a.isOverdue) ||
      (a.isOverdue ? byDeadline : 0) ||
      Number(a.nextDate === undefined) - Number(b.nextDate === undefined) ||
      (a.nextDate ?? "").localeCompare(b.nextDate ?? "") ||
      (a.nextDate === undefined ? (b.lastEnd ?? "").localeCompare(a.lastEnd ?? "") : 0) ||
      byDeadline
    )
  })
  return reminders
}
