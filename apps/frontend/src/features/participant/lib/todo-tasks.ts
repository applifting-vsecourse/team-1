import type { DocumentState } from "@/lib/documents"

import type { MyApplication, MyApplicationTerm } from "@/features/participant/api/applications"
import { documentTask, type DocumentTask } from "@/features/participant/lib/document-tasks"
import { paymentTask, type PaymentTask } from "@/features/participant/lib/payment-task"

export type TodoTask =
  | { kind: "payment"; payment: PaymentTask }
  | { kind: "transport"; term: MyApplicationTerm }
  | { kind: "meals" }
  | { kind: "health" }
  | { kind: "wishes"; term: MyApplicationTerm }
  | { kind: "document"; document: DocumentState; task: DocumentTask }

/** The application still takes part in the term: it is asked for the same things from the first day (D-270). */
const takesPart = (term: MyApplicationTerm): boolean =>
  term.status === "TO_EVALUATE" || term.status === "CONFIRMED" || term.status === "WAITLISTED"

/**
 * What the applicant still has to settle, in the order of D-270: the debt, a transport for each
 * term it is offered in, the meals, the health restriction (both once for the application) and
 * the roommate wishes of each term and, last, the documents. Everything but the debt is asked for right after the
 * application is sent, also for a term to evaluate and for a substitute. The first task is the
 * page's main action.
 */
export function todoTasks(application: MyApplication, documents: DocumentState[] = []): TodoTask[] {
  const payment = paymentTask(application)
  // After the term is over the choice can no longer be changed, so the task is gone (D-192).
  const open = application.terms.filter((term) => takesPart(term) && term.termEditable)
  return [
    ...(payment ? [{ kind: "payment" as const, payment }] : []),
    ...open
      .filter((term) => term.transportOffered && !term.transportDecided)
      .map((term) => ({ kind: "transport" as const, term })),
    ...(application.mealsEditable && !application.mealsDecided ? [{ kind: "meals" as const }] : []),
    ...(application.modules.documentsLogistics && !application.healthDecided
      ? [{ kind: "health" as const }]
      : []),
    ...open
      .filter((term) => term.roomWishes?.length === 0 && !term.noRoomWishes)
      .map((term) => ({ kind: "wishes" as const, term })),
    // A document comes last, after the roommate wishes (D-394).
    ...documents.flatMap((document) => {
      const task = documentTask(document)
      return task ? [{ kind: "document" as const, document, task }] : []
    }),
  ]
}
