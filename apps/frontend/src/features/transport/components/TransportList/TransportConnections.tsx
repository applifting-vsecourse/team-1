import { Plus } from "lucide-react"
import { useTranslation } from "react-i18next"

import { EmptyState } from "@/components/molecules/EmptyState"
import { Button } from "@/components/ui/button"

import type { TransportSummary } from "@/features/transport/api/transport"
import { TransportCard } from "@/features/transport/components/TransportCard/TransportCard"

type TransportConnectionsProps = {
  eventId: string
  transports: TransportSummary[]
  isPrintPreparing: boolean
  onAdd: () => void
  onPrint: (transport: TransportSummary) => void
  onEdit: (transport: TransportSummary) => void
  onDelete: (transport: TransportSummary) => void
}

/** The transports of the chosen term. */
export function TransportConnections({
  eventId,
  transports,
  isPrintPreparing,
  onAdd,
  onPrint,
  onEdit,
  onDelete,
}: TransportConnectionsProps) {
  const { t } = useTranslation("transport")

  return (
    <section aria-label={t("listTitle")}>
      {transports.length > 0 ? (
        <ul className="flex flex-col gap-4">
          {transports.map((item) => (
            <li key={item.id}>
              <TransportCard
                eventId={eventId}
                transport={item}
                isPrintPreparing={isPrintPreparing}
                onPrint={() => onPrint(item)}
                onEdit={() => {
                  onEdit(item)
                }}
                onDelete={() => {
                  onDelete(item)
                }}
              />
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState
          className="mx-auto max-w-90 px-4 py-16"
          title={t("empty")}
          message={t("add")}
          action={
            <Button
              size="lg"
              className="w-full max-w-58 sm:max-w-none"
              onClick={onAdd}
            >
              <Plus aria-hidden />
              {t("add")}
            </Button>
          }
        />
      )}
    </section>
  )
}
