import { useQueryClient } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { useSpreadsheetExport } from "@/components/molecules/SpreadsheetExportAction"
import { spreadsheetDateTime } from "@/lib/spreadsheet-date"
import { termDatesLine } from "@/lib/term-label"

import {
  transportParticipantsQueryOptions,
  type TermTransport,
  type TransportSummary,
} from "@/features/transport/api/transport"

export function useTransportSpreadsheetExport(eventId: string, term: TermTransport | undefined) {
  const { t } = useTranslation(["transport", "common"])
  const client = useQueryClient()
  const nameOf = (item: TransportSummary) => (item.kind === "OWN" ? t("own") : item.name)
  const whenOf = (item: TransportSummary) =>
    item.departureAt ? spreadsheetDateTime(item.departureAt) : null

  return useSpreadsheetExport(
    t("title"),
    async () => {
      if (!term) return []
      const termLabel = termDatesLine({ ...term, name: term.termName })
      const rides = await Promise.all(
        term.transports.map(async (ride) => ({
          ride,
          participants: (
            await client.fetchQuery(transportParticipantsQueryOptions(eventId, ride.id))
          ).participants,
        })),
      )
      return [
        {
          sheet: t("title"),
          headers: [
            t("termLabel"),
            t("nameColumn"),
            t("departureColumn"),
            t("placeColumn"),
            t("spreadsheetExport.participants", { ns: "common" }),
          ],
          rows: rides.map(({ ride, participants }) => [
            termLabel,
            nameOf(ride),
            whenOf(ride),
            ride.departurePlace,
            participants.length,
          ]),
        },
        {
          sheet: t("spreadsheetExport.participants", { ns: "common" }),
          headers: [
            t("termLabel"),
            t("choiceLabel"),
            t("spreadsheetExport.name", { ns: "common" }),
            t("spreadsheetExport.email", { ns: "common" }),
            t("spreadsheetExport.phone", { ns: "common" }),
          ],
          rows: rides.flatMap(({ ride, participants }) =>
            participants.map((person) => [
              termLabel,
              nameOf(ride),
              person.name,
              person.email,
              person.phone,
            ]),
          ),
        },
      ]
    },
    !term,
  )
}
