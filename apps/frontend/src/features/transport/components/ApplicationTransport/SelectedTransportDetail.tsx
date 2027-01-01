import { useTranslation } from "react-i18next"

import { Card } from "@/components/ui/card"

import type { ApplicationTransport, TransportRole } from "@/features/transport/api/transport"
import { TransportInstructions } from "@/features/transport/components/ApplicationTransport/TransportInstructions"
import { departureText } from "@/features/transport/lib/departure"

/** Where and when the chosen transport leaves; the participant can also copy it, the organizer reads it. */
export function SelectedTransportDetail({
  option,
  writer,
}: {
  option: ApplicationTransport["terms"][number]["options"][number]
  writer: TransportRole
}) {
  const { t } = useTranslation("transport")

  if (writer === "participant") {
    return (
      <TransportInstructions
        key={option.id}
        departureAt={option.departureAt}
        departurePlace={option.departurePlace}
        instructions={option.instructions}
      />
    )
  }
  return (
    <Card className="gap-4 p-4">
      {option.departureAt ? (
        <>
          <h4 className="text-2xl font-bold tracking-tight">{t("departureTitle")}</h4>
          <p>{departureText(option.departureAt, t("at"))}</p>
          <p>{option.departurePlace}</p>
        </>
      ) : null}
      {option.instructions ? (
        <>
          <h4 className="text-2xl font-bold tracking-tight">{t("instructionsTitle")}</h4>
          <p className="whitespace-pre-line">{option.instructions}</p>
        </>
      ) : null}
    </Card>
  )
}
