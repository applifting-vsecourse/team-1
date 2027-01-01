import { useTranslation } from "react-i18next"

import { useSpreadsheetExport } from "@/components/molecules/SpreadsheetExportAction"
import { spreadsheetDate, spreadsheetDateTime } from "@/lib/spreadsheet-date"
import { termDatesLine } from "@/lib/term-label"

import { recordKitchenSummaryAction, type KitchenTerm } from "@/features/meals/api/meals"
import { getKitchenParticipantNotes } from "@/features/meals/components/KitchenSummary/lib/kitchen-participant-notes"
import { getKitchenCombinationName } from "@/features/meals/lib/kitchen-combination-name"
import { useMealLabel } from "@/features/meals/lib/meal-label"

export function useKitchenSpreadsheetExport(eventId: string, term: KitchenTerm | undefined) {
  const { t } = useTranslation(["meals", "common"])
  const mealLabel = useMealLabel()

  return useSpreadsheetExport(
    t("kitchen.summaryView"),
    async () => {
      if (!term) return []
      // Recorded first: when it fails there is no file.
      await recordKitchenSummaryAction(eventId, term, "EXPORT")
      const termLabel = termDatesLine(term)
      const termHeader = t("kitchen.termLabel")
      const dayTotal = t("kitchen.exportDayTotal")
      const combinationName = getKitchenCombinationName(
        term.options,
        t("kitchen.regularCombination"),
      )
      return [
        {
          sheet: t("kitchen.dailyMeals"),
          headers: [
            termHeader,
            t("kitchen.day"),
            t("kitchen.exportCombination"),
            ...term.meals.map(mealLabel),
          ],
          rows: term.dailyMeals.flatMap((day) => {
            const date = spreadsheetDate(day.date)
            return [
              [termLabel, date, dayTotal, ...term.meals.map(({ id }) => day.counts[id])],
              ...day.combinations.map(({ optionIds, counts }) => [
                termLabel,
                date,
                combinationName(optionIds),
                ...term.meals.map(({ id }) => counts[id]),
              ]),
            ]
          }),
        },
        {
          sheet: t("kitchen.exportDinerNotes"),
          headers: [
            termHeader,
            t("kitchen.nameColumn"),
            t("kitchen.allergiesColumn"),
            t("kitchen.requestColumn"),
            t("kitchen.lateArrival"),
            t("kitchen.earlyDeparture"),
            t("spreadsheetExport.email", { ns: "common" }),
            t("spreadsheetExport.phone", { ns: "common" }),
          ],
          rows: [
            ...getKitchenParticipantNotes(term, term.stays).map((person) => [
              termLabel,
              `${person.firstName} ${person.lastName}`,
              person.allergies,
              person.specialRequest,
              person.lateArrival ? spreadsheetDateTime(person.lateArrival) : null,
              person.earlyDeparture ? spreadsheetDateTime(person.earlyDeparture) : null,
              person.email,
              person.phone,
            ]),
            ...(term.team ?? []).flatMap(({ name, allergies }) =>
              allergies
                ? [
                    [
                      termLabel,
                      `${name} (${t("kitchen.teamBadge")})`,
                      allergies,
                      null,
                      null,
                      null,
                      null,
                      null,
                    ],
                  ]
                : [],
            ),
          ],
        },
        {
          sheet: termHeader,
          headers: [termHeader, t("kitchen.exportDinerCount")],
          rows: [[termLabel, term.total]],
        },
      ]
    },
    !term,
  )
}
