import { createFileRoute } from "@tanstack/react-router"

import { BankStatementImportPage } from "@/features/event-overview/components/BankStatementImportPage"

// A sub-page of Payments (Finance): the escaped `payments_` keeps the payments overview from
// becoming its layout, the URL still sits under /payments.
export const Route = createFileRoute("/organizer/_app/events/$eventId/payments_/import")({
  component: BankStatementImportRoute,
})

function BankStatementImportRoute() {
  const { eventId } = Route.useParams()
  return <BankStatementImportPage eventId={eventId} />
}
