import type { MyApplication, MyApplicationTerm } from "@/features/participant/api/applications"
import { paymentTask, type PaymentTask } from "@/features/participant/lib/payment-task"

export type TodoTask =
  { kind: "payment"; payment: PaymentTask } | { kind: "transport"; term: MyApplicationTerm }

/**
 * What the applicant still has to settle, most urgent first: the debt, then a transport to choose
 * for each confirmed term. The first one is the page's main action.
 */
export function todoTasks(application: MyApplication): TodoTask[] {
  const payment = paymentTask(application)
  return [
    ...(payment ? [{ kind: "payment" as const, payment }] : []),
    // After the term is over the choice can no longer be changed, so the task is gone (D-192).
    ...application.terms
      .filter(
        (term) =>
          term.status === "CONFIRMED" &&
          term.transportOffered &&
          term.termEditable &&
          !term.transportDecided,
      )
      .map((term) => ({ kind: "transport" as const, term })),
  ]
}
